from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_tenant_id
from ..models import AccountSet, Voucher, VoucherLine
from ..schemas import BalanceSheetReport, CashFlowReport, IncomeStatementReport, TrialBalanceReport, TrialBalanceRow

router = APIRouter(prefix="/account-sets/{account_set_id}/reports", tags=["reports"])

REVENUE_PREFIXES = ("6001", "6051", "6301")
EXPENSE_PREFIXES = ("6401", "6402", "6403", "6601", "6602", "6603", "6711")

def posted_lines(db: Session, tenant_id: str, account_set_id: str):
    account_set = db.query(AccountSet).filter(AccountSet.id == account_set_id, AccountSet.tenant_id == tenant_id).first()
    if not account_set:
        raise HTTPException(status_code=404, detail="账套不存在")
    return db.query(VoucherLine).join(Voucher, VoucherLine.voucher_id == Voucher.id).filter(
        Voucher.tenant_id == tenant_id, Voucher.account_set_id == account_set_id, Voucher.status == "已过账"
    ).all()

@router.get("/trial-balance", response_model=TrialBalanceReport)
def trial_balance(account_set_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows: dict[str, dict[str, float]] = {}
    for line in posted_lines(db, tenant_id, account_set_id):
        item = rows.setdefault(line.account, {"debit": 0.0, "credit": 0.0})
        item["debit"] += float(line.debit or 0)
        item["credit"] += float(line.credit or 0)
    result = [TrialBalanceRow(account=account, debit=round(values["debit"], 2), credit=round(values["credit"], 2), balance=round(values["debit"] - values["credit"], 2)) for account, values in sorted(rows.items())]
    debit_total = round(sum(row.debit for row in result), 2)
    credit_total = round(sum(row.credit for row in result), 2)
    return TrialBalanceReport(rows=result, debit_total=debit_total, credit_total=credit_total, balanced=abs(debit_total - credit_total) < 0.01)

@router.get("/income-statement", response_model=IncomeStatementReport)
def income_statement(account_set_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = []
    revenue = expense = 0.0
    for line in posted_lines(db, tenant_id, account_set_id):
        code = line.account.split(" ", 1)[0]
        if code.startswith(REVENUE_PREFIXES):
            amount = float(line.credit or 0) - float(line.debit or 0)
            revenue += amount
            rows.append({"account": line.account, "type": "收入", "amount": round(amount, 2)})
        elif code.startswith(EXPENSE_PREFIXES):
            amount = float(line.debit or 0) - float(line.credit or 0)
            expense += amount
            rows.append({"account": line.account, "type": "费用", "amount": round(amount, 2)})
    return IncomeStatementReport(revenue=round(revenue, 2), expense=round(expense, 2), profit=round(revenue - expense, 2), rows=rows)

@router.get("/balance-sheet", response_model=BalanceSheetReport)
def balance_sheet(account_set_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    balances: dict[str, float] = {}
    for line in posted_lines(db, tenant_id, account_set_id):
        balances[line.account] = balances.get(line.account, 0.0) + float(line.debit or 0) - float(line.credit or 0)
    rows: list[dict] = []
    assets = liabilities = equity = 0.0
    revenue = expense = 0.0
    for account, balance in sorted(balances.items()):
        code = account.split(" ", 1)[0]
        if code.startswith("1"):
            assets += balance
            rows.append({"category": "资产", "item": account, "amount": round(balance, 2)})
        elif code.startswith("2"):
            liabilities += -balance
            rows.append({"category": "负债", "item": account, "amount": round(-balance, 2)})
        elif code.startswith("4"):
            equity += -balance
            rows.append({"category": "所有者权益", "item": account, "amount": round(-balance, 2)})
        elif code.startswith(REVENUE_PREFIXES):
            revenue += -balance
        elif code.startswith(EXPENSE_PREFIXES):
            expense += balance
    profit = revenue - expense
    equity += profit
    if abs(profit) > 0.001:
        rows.append({"category": "所有者权益", "item": "本期未分配利润", "amount": round(profit, 2)})
    assets = round(assets, 2)
    liabilities = round(liabilities, 2)
    equity = round(equity, 2)
    return BalanceSheetReport(assets=assets, liabilities=liabilities, equity=equity, balanced=abs(assets - liabilities - equity) < 0.01, rows=rows)


@router.get("/cash-flow", response_model=CashFlowReport)
def cash_flow(account_set_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    vouchers = db.query(Voucher).filter(Voucher.tenant_id == tenant_id, Voucher.account_set_id == account_set_id, Voucher.status == "已过账").all()
    operating = investing = financing = 0.0
    rows: list[dict] = []
    for voucher in vouchers:
        cash_lines = [line for line in voucher.lines if line.account.split(" ", 1)[0].startswith(("1001", "1002"))]
        if not cash_lines:
            continue
        amount = round(sum(float(line.debit or 0) - float(line.credit or 0) for line in cash_lines), 2)
        if abs(amount) < 0.001:
            continue
        counter = [line for line in voucher.lines if line not in cash_lines]
        counter_code = counter[0].account.split(" ", 1)[0] if counter else ""
        if counter_code.startswith(("16", "17")):
            category = "投资活动"
            investing += amount
        elif counter_code.startswith(("2", "4")):
            category = "筹资活动"
            financing += amount
        else:
            category = "经营活动"
            operating += amount
        rows.append({"category": category, "item": voucher.summary, "amount": amount})
    operating = round(operating, 2)
    investing = round(investing, 2)
    financing = round(financing, 2)
    return CashFlowReport(operating=operating, investing=investing, financing=financing, net=round(operating + investing + financing, 2), rows=rows)

