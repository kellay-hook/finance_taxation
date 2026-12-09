from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import AccountSet, Client, FixedAsset, User, Voucher, VoucherLine
from ..schemas import DepreciationRequest, DepreciationResult, FixedAssetCreate, FixedAssetDispose, FixedAssetDisposeResult, FixedAssetOut

router = APIRouter(prefix="/fixed-assets", tags=["fixed-assets"])

@router.get("", response_model=list[FixedAssetOut])
def list_assets(client_id: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(FixedAsset).filter(FixedAsset.tenant_id == tenant_id)
    if client_id:
        query = query.filter(FixedAsset.client_id == client_id)
    return [FixedAssetOut.model_validate(row) for row in query.order_by(FixedAsset.start_date.desc()).all()]

@router.post("", response_model=FixedAssetOut, status_code=201)
def create_asset(payload: FixedAssetCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    monthly = round(payload.original_value * (1 - payload.salvage_rate) / payload.useful_months, 2)
    asset = FixedAsset(
        tenant_id=tenant_id, client_id=client.id, client_name=client.name, category=payload.category,
        name=payload.name, original_value=payload.original_value, salvage_rate=payload.salvage_rate,
        useful_months=payload.useful_months, start_date=payload.start_date, monthly_dep=monthly,
    )
    db.add(asset)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="fixed_asset.create", object_type="fixed_asset", object_id=asset.id, detail={"name": asset.name, "original_value": float(asset.original_value)})
    db.commit()
    db.refresh(asset)
    return FixedAssetOut.model_validate(asset)

@router.post("/{asset_id}/dispose", response_model=FixedAssetDisposeResult, status_code=201)
def dispose_asset(asset_id: str, payload: FixedAssetDispose, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    asset = db.query(FixedAsset).filter(FixedAsset.id == asset_id, FixedAsset.tenant_id == tenant_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="资产不存在")
    if asset.status == "已处置":
        raise HTTPException(status_code=409, detail="资产已处置")
    account_set = db.query(AccountSet).filter(AccountSet.tenant_id == tenant_id, AccountSet.client_id == asset.client_id).first()
    if not account_set:
        raise HTTPException(status_code=404, detail="该客户尚未建账，无法生成处置凭证")
    net_book_value = round(float(asset.original_value or 0) - float(asset.accumulated_dep or 0), 2)
    gain_loss = round(payload.proceeds - net_book_value, 2)
    count = db.query(Voucher).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == account_set.id).count() + 1
    lines: list[VoucherLine] = [
        VoucherLine(account="1602 累计折旧", summary=f"处置{asset.name}", debit=float(asset.accumulated_dep or 0), credit=0),
        VoucherLine(account="1002 银行存款", summary=f"处置{asset.name}", debit=payload.proceeds, credit=0),
        VoucherLine(account="1601 固定资产", summary=f"处置{asset.name}", debit=0, credit=float(asset.original_value or 0)),
    ]
    if gain_loss >= 0:
        lines.append(VoucherLine(account="6301 营业外收入", summary="固定资产处置收益", debit=0, credit=gain_loss))
    else:
        lines.append(VoucherLine(account="6711 营业外支出", summary="固定资产处置损失", debit=abs(gain_loss), credit=0))
    total_debit = round(sum(float(line.debit or 0) for line in lines), 2)
    voucher = Voucher(
        tenant_id=tenant_id, account_set_id=account_set.id, no=f"记-{count:04d}", date=payload.disposal_date,
        summary=f"处置固定资产：{asset.name}", status="待审核", amount=total_debit, creator=user.name, source_type="asset",
    )
    db.add(voucher)
    db.flush()
    for line in lines:
        line.voucher_id = voucher.id
    db.add_all(lines)
    asset.status = "已处置"
    account_set.voucher_count = (account_set.voucher_count or 0) + 1
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="fixed_asset.dispose", object_type="voucher", object_id=voucher.id, detail={"asset": asset.id, "gain_loss": gain_loss, "proceeds": payload.proceeds})
    db.commit()
    return FixedAssetDisposeResult(asset_id=asset.id, disposal_voucher_id=voucher.id, net_book_value=net_book_value, gain_loss=gain_loss)

@router.post("/depreciate", response_model=DepreciationResult, status_code=201)
def depreciate(payload: DepreciationRequest, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    assets = db.query(FixedAsset).filter(FixedAsset.tenant_id == tenant_id, FixedAsset.client_id == payload.client_id, FixedAsset.status == "使用中").all()
    if not assets:
        raise HTTPException(status_code=422, detail="该客户没有可计提折旧的固定资产")
    account_set = None
    if payload.account_set_id:
        account_set = db.query(AccountSet).filter(AccountSet.id == payload.account_set_id, AccountSet.tenant_id == tenant_id).first()
    if not account_set:
        account_set = db.query(AccountSet).filter(AccountSet.tenant_id == tenant_id, AccountSet.client_id == payload.client_id).first()
    if not account_set:
        raise HTTPException(status_code=404, detail="该客户尚未建账")
    amount = round(sum(float(asset.monthly_dep or 0) for asset in assets), 2)
    if amount <= 0:
        raise HTTPException(status_code=422, detail="本月折旧金额为 0")
    count = db.query(Voucher).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == account_set.id).count() + 1
    voucher = Voucher(
        tenant_id=tenant_id, account_set_id=account_set.id, no=f"记-{count:04d}", date=date.today(),
        summary=f"计提{payload.period}固定资产折旧", status="待审核", amount=amount, creator=user.name, source_type="asset",
    )
    db.add(voucher)
    db.flush()
    db.add_all([
        VoucherLine(voucher_id=voucher.id, account="6602 管理费用-折旧费", summary="计提固定资产折旧", debit=amount, credit=0),
        VoucherLine(voucher_id=voucher.id, account="1602 累计折旧", summary="计提固定资产折旧", debit=0, credit=amount),
    ])
    for asset in assets:
        asset.accumulated_dep = float(asset.accumulated_dep or 0) + float(asset.monthly_dep or 0)
    account_set.voucher_count = (account_set.voucher_count or 0) + 1
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="fixed_asset.depreciate", object_type="voucher", object_id=voucher.id, detail={"amount": amount, "assets": len(assets), "period": payload.period})
    db.commit()
    return DepreciationResult(amount=amount, asset_count=len(assets), voucher_id=voucher.id)
