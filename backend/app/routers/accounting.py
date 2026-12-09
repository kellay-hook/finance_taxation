from datetime import date, datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import AccountSet, Client, User, Voucher, VoucherLine
from ..schemas import AccountSetBatchCloseRequest, AccountSetCreate, AccountSetOut, VoucherCreate, VoucherOut

router = APIRouter(tags=["accounting"])

@router.get("/account-sets", response_model=list[AccountSetOut])
def list_account_sets(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(AccountSet).filter(AccountSet.tenant_id == tenant_id).all()
    return [AccountSetOut.model_validate(a) for a in rows]

@router.post("/account-sets", response_model=AccountSetOut, status_code=201)
def create_account_set(payload: AccountSetCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    existing = db.query(AccountSet).filter(AccountSet.tenant_id == tenant_id, AccountSet.client_id == client.id, AccountSet.period == payload.period).first()
    if existing:
        raise HTTPException(status_code=409, detail="该客户本期账套已存在")
    row = AccountSet(tenant_id=tenant_id, client_id=client.id, client_name=client.name, standard=payload.standard, period=payload.period, status="进行中", accountant=payload.accountant)
    db.add(row)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="account_set.create", object_type="account_set", object_id=row.id, detail={"client": client.name, "period": row.period})
    db.commit()
    db.refresh(row)
    return AccountSetOut.model_validate(row)

@router.post("/account-sets/{account_set_id}/close", response_model=AccountSetOut)
def close_account_set(account_set_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.query(AccountSet).filter(AccountSet.id == account_set_id, AccountSet.tenant_id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="账套不存在")
    if row.status == "已结账":
        return AccountSetOut.model_validate(row)
    unposted = db.query(Voucher).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == row.id, Voucher.status != "已过账").count()
    if unposted:
        raise HTTPException(status_code=409, detail=f"仍有 {unposted} 张凭证未过账，不能结账")
    row.status = "已结账"
    row.last_close = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="account_set.close", object_type="account_set", object_id=row.id, detail={"period": row.period})
    db.commit()
    db.refresh(row)
    return AccountSetOut.model_validate(row)

@router.post("/account-sets/batch-close", response_model=dict)
def batch_close_account_sets(payload: AccountSetBatchCloseRequest, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    closed = 0
    failed: list[dict] = []
    for account_set_id in payload.ids:
        row = db.query(AccountSet).filter(AccountSet.id == account_set_id, AccountSet.tenant_id == tenant_id).first()
        if not row:
            failed.append({"id": account_set_id, "reason": "账套不存在"})
            continue
        unposted = db.query(Voucher).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == row.id, Voucher.status != "已过账").count()
        if unposted:
            failed.append({"id": row.id, "name": row.client_name, "reason": f"{unposted} 张凭证未过账"})
            continue
        if row.status != "已结账":
            row.status = "已结账"
            row.last_close = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
            closed += 1
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="account_set.batch_close", object_type="account_set", object_id="", detail={"closed": closed, "failed": len(failed)})
    db.commit()
    return {"closed": closed, "failed": failed}

@router.get("/vouchers", response_model=list[VoucherOut])
def list_vouchers(account_set_id: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(Voucher).options(selectinload(Voucher.lines)).filter(Voucher.tenant_id == tenant_id)
    if account_set_id:
        query = query.filter(Voucher.account_set_id == account_set_id)
    rows = query.order_by(Voucher.created_at.desc()).all()
    return [VoucherOut.model_validate(v) for v in rows]

@router.get("/account-sets/{account_set_id}/vouchers", response_model=list[VoucherOut])
def list_account_set_vouchers(account_set_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Voucher).options(selectinload(Voucher.lines)).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == account_set_id).order_by(Voucher.created_at.desc()).all()
    return [VoucherOut.model_validate(v) for v in rows]

@router.post("/account-sets/{account_set_id}/vouchers", response_model=VoucherOut, status_code=201)
def create_voucher(account_set_id: str, payload: VoucherCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    account_set = db.query(AccountSet).filter(AccountSet.id == account_set_id, AccountSet.tenant_id == tenant_id).first()
    if not account_set:
        raise HTTPException(status_code=404, detail="账套不存在")
    if account_set.status == "已结账":
        raise HTTPException(status_code=409, detail="账套已结账，不能新增凭证")
    if len(payload.lines) < 2:
        raise HTTPException(status_code=422, detail="凭证至少需要两条分录")
    debit = sum(float(line.debit or 0) for line in payload.lines)
    credit = sum(float(line.credit or 0) for line in payload.lines)
    if abs(debit - credit) > 0.001 or debit <= 0:
        raise HTTPException(status_code=422, detail=f"借贷不平衡：借方 {debit:.2f}，贷方 {credit:.2f}")
    count = db.query(Voucher).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == account_set_id).count() + 1
    voucher = Voucher(
        tenant_id=tenant_id, account_set_id=account_set_id, no=f"记-{count:04d}", date=payload.date or date.today(),
        summary=payload.summary, status="待审核", amount=debit, creator=payload.creator,
    )
    db.add(voucher)
    db.flush()
    for line in payload.lines:
        db.add(VoucherLine(voucher_id=voucher.id, account=line.account, summary=line.summary, debit=line.debit, credit=line.credit, aux_type=line.aux_type, aux_name=line.aux_name))
    account_set.voucher_count = (account_set.voucher_count or 0) + 1
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="voucher.create", object_type="voucher", object_id=voucher.id, detail={"debit": debit, "credit": credit})
    db.commit()
    db.refresh(voucher)
    return VoucherOut.model_validate(voucher)

@router.post("/vouchers/{voucher_id}/review", response_model=VoucherOut)
def review_voucher(voucher_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    voucher = db.query(Voucher).options(selectinload(Voucher.lines)).filter(Voucher.id == voucher_id, Voucher.tenant_id == tenant_id).first()
    if not voucher:
        raise HTTPException(status_code=404, detail="凭证不存在")
    if voucher.status != "待审核":
        raise HTTPException(status_code=409, detail="仅待审核凭证可审核")
    if voucher.creator == user.name:
        raise HTTPException(status_code=403, detail="制单人不能审核自己的凭证")
    voucher.status = "已审核"
    voucher.reviewer = user.name
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="voucher.review", object_type="voucher", object_id=voucher.id)
    db.commit()
    db.refresh(voucher)
    return VoucherOut.model_validate(voucher)

@router.post("/vouchers/{voucher_id}/post", response_model=VoucherOut)
def post_voucher(voucher_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    voucher = db.query(Voucher).options(selectinload(Voucher.lines)).filter(Voucher.id == voucher_id, Voucher.tenant_id == tenant_id).first()
    if not voucher:
        raise HTTPException(status_code=404, detail="凭证不存在")
    if voucher.status != "已审核":
        raise HTTPException(status_code=409, detail="仅已审核凭证可过账")
    voucher.status = "已过账"
    voucher.posted_at = datetime.now(timezone.utc)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="voucher.post", object_type="voucher", object_id=voucher.id)
    db.commit()
    db.refresh(voucher)
    return VoucherOut.model_validate(voucher)

@router.post("/vouchers/{voucher_id}/reverse", response_model=VoucherOut, status_code=201)
def reverse_voucher(voucher_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    voucher = db.query(Voucher).options(selectinload(Voucher.lines)).filter(Voucher.id == voucher_id, Voucher.tenant_id == tenant_id).first()
    if not voucher:
        raise HTTPException(status_code=404, detail="凭证不存在")
    if voucher.status != "已过账":
        raise HTTPException(status_code=409, detail="仅已过账凭证可红冲")
    existing = db.query(Voucher).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == voucher.account_set_id, Voucher.source_type == "reversal", Voucher.summary.like(f"%{voucher.no}%")).first()
    if existing:
        raise HTTPException(status_code=409, detail="该凭证已红冲")
    account_set = db.query(AccountSet).filter(AccountSet.id == voucher.account_set_id, AccountSet.tenant_id == tenant_id).first()
    if account_set and account_set.status == "已结账":
        raise HTTPException(status_code=409, detail="账套已结账，不能红冲")
    count = db.query(Voucher).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == voucher.account_set_id).count() + 1
    reversal = Voucher(
        tenant_id=tenant_id, account_set_id=voucher.account_set_id, no=f"记-{count:04d}", date=date.today(),
        summary=f"红冲 {voucher.no}：{voucher.summary}", status="已过账", amount=float(voucher.amount or 0), creator=user.name, source_type="reversal", posted_at=datetime.now(timezone.utc),
    )
    db.add(reversal)
    db.flush()
    for line in voucher.lines:
        db.add(VoucherLine(voucher_id=reversal.id, account=line.account, summary=f"红冲 {voucher.no}", debit=line.credit, credit=line.debit))
    voucher.status = "已红冲"
    if account_set:
        account_set.voucher_count = (account_set.voucher_count or 0) + 1
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="voucher.reverse", object_type="voucher", object_id=reversal.id, detail={"original": voucher.id, "original_no": voucher.no})
    db.commit()
    db.refresh(reversal)
    return VoucherOut.model_validate(reversal)



@router.get("/account-sets/{account_set_id}/reports/auxiliary")
def auxiliary_report(account_set_id: str, aux_type: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    account_set = db.query(AccountSet).filter(AccountSet.id == account_set_id, AccountSet.tenant_id == tenant_id).first()
    if not account_set:
        raise HTTPException(status_code=404, detail="账套不存在")
    query = db.query(VoucherLine).join(Voucher, Voucher.id == VoucherLine.voucher_id).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == account_set_id, Voucher.status == "已过账")
    if aux_type:
        query = query.filter(VoucherLine.aux_type == aux_type)
    rows = query.all()
    grouped: dict[tuple[str, str], dict] = {}
    for line in rows:
        key = (line.aux_type or "未分类", line.aux_name or "未指定")
        item = grouped.setdefault(key, {"auxType": key[0], "auxName": key[1], "debit": 0.0, "credit": 0.0})
        item["debit"] += float(line.debit or 0)
        item["credit"] += float(line.credit or 0)
    result = []
    for item in grouped.values():
        item["balance"] = round(item["debit"] - item["credit"], 2)
        item["debit"] = round(item["debit"], 2)
        item["credit"] = round(item["credit"], 2)
        result.append(item)
    return {"accountSetId": account_set_id, "auxType": aux_type, "rows": result, "total": len(result)}
