from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import AccountSet, Client, PayrollItem, PayrollRun, User, Voucher, VoucherLine
from ..schemas import PayrollCalculate, PayrollItemIn, PayrollRunOut

router = APIRouter(prefix="/payroll-runs", tags=["payroll"])

DEFAULT_ITEMS = [
    PayrollItemIn(name="连保国", department="管理层", gross=28000, social=2240, housing_fund=1680, tax=3860),
    PayrollItemIn(name="王会计", department="财务部", gross=12000, social=960, housing_fund=720, tax=290),
    PayrollItemIn(name="李研发", department="研发部", gross=18000, social=1440, housing_fund=1080, tax=1120),
    PayrollItemIn(name="赵销售", department="销售部", gross=9500, social=760, housing_fund=570, tax=0),
]

@router.get("", response_model=list[PayrollRunOut])
def list_runs(period: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(PayrollRun).options(selectinload(PayrollRun.items)).filter(PayrollRun.tenant_id == tenant_id)
    if period:
        query = query.filter(PayrollRun.period == period)
    return [PayrollRunOut.model_validate(row) for row in query.order_by(PayrollRun.created_at.desc()).all()]

@router.post("/calculate", response_model=PayrollRunOut, status_code=201)
def calculate_payroll(payload: PayrollCalculate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    existing = db.query(PayrollRun).filter(PayrollRun.tenant_id == tenant_id, PayrollRun.client_id == client.id, PayrollRun.period == payload.period).first()
    if existing:
        return PayrollRunOut.model_validate(existing)
    items = payload.items or DEFAULT_ITEMS
    run = PayrollRun(tenant_id=tenant_id, client_id=client.id, client_name=client.name, period=payload.period, status="待审核")
    db.add(run)
    db.flush()
    gross_total = social_total = tax_total = net_total = 0.0
    for item in items:
        net = round(item.gross - item.social - item.housing_fund - item.tax, 2)
        gross_total += item.gross
        social_total += item.social + item.housing_fund
        tax_total += item.tax
        net_total += net
        db.add(PayrollItem(payroll_run_id=run.id, name=item.name, department=item.department, gross=item.gross, social=item.social, housing_fund=item.housing_fund, tax=item.tax, net=net))
    run.gross_total = round(gross_total, 2)
    run.social_total = round(social_total, 2)
    run.tax_total = round(tax_total, 2)
    run.net_total = round(net_total, 2)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="payroll.calculate", object_type="payroll_run", object_id=run.id, detail={"period": payload.period, "gross": run.gross_total})
    db.commit()
    db.refresh(run)
    return PayrollRunOut.model_validate(run)

@router.post("/{run_id}/post", response_model=PayrollRunOut)
def post_payroll(run_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    run = db.query(PayrollRun).options(selectinload(PayrollRun.items)).filter(PayrollRun.id == run_id, PayrollRun.tenant_id == tenant_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="工资表不存在")
    if run.status == "已生成凭证":
        raise HTTPException(status_code=409, detail="工资凭证已生成")
    account_set = db.query(AccountSet).filter(AccountSet.tenant_id == tenant_id, AccountSet.client_id == run.client_id).first()
    if not account_set:
        raise HTTPException(status_code=404, detail="该客户尚未建账")
    count = db.query(Voucher).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == account_set.id).count() + 1
    amount = float(run.gross_total or 0) + float(run.social_total or 0)
    voucher = Voucher(
        tenant_id=tenant_id, account_set_id=account_set.id, no=f"记-{count:04d}", date=date.today(),
        summary=f"计提{run.period}工资及社保", status="待审核", amount=amount, creator=user.name, source_type="payroll",
    )
    db.add(voucher)
    db.flush()
    db.add_all([
        VoucherLine(voucher_id=voucher.id, account="6602 管理费用-工资", summary="计提工资", debit=float(run.gross_total or 0), credit=0),
        VoucherLine(voucher_id=voucher.id, account="2211 应付职工薪酬", summary="计提工资", debit=0, credit=float(run.gross_total or 0)),
        VoucherLine(voucher_id=voucher.id, account="6602 管理费用-社保公积金", summary="计提社保公积金", debit=float(run.social_total or 0), credit=0),
        VoucherLine(voucher_id=voucher.id, account="2241 其他应付款-社保公积金", summary="计提社保公积金", debit=0, credit=float(run.social_total or 0)),
    ])
    run.status = "已生成凭证"
    account_set.voucher_count = (account_set.voucher_count or 0) + 1
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="payroll.post", object_type="voucher", object_id=voucher.id, detail={"run": run.id, "amount": amount})
    db.commit()
    db.refresh(run)
    return PayrollRunOut.model_validate(run)
