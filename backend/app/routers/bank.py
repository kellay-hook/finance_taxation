from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import BankStatement, Client, Receipt, Receivable, User
from ..schemas import BankStatementCreate, BankStatementOut

router = APIRouter(prefix="/bank-statements", tags=["bank"])


@router.get("", response_model=list[BankStatementOut])
def list_statements(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    return [BankStatementOut.model_validate(row) for row in db.query(BankStatement).filter(BankStatement.tenant_id == tenant_id).order_by(BankStatement.created_at.desc()).all()]


@router.post("", response_model=BankStatementOut, status_code=201)
def create_statement(payload: BankStatementCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    stmt = BankStatement(tenant_id=tenant_id, client_id=client.id, client_name=client.name, account_name=payload.account_name, account_no=payload.account_no, period=payload.period, filename=payload.filename, rows=payload.rows, matched_count=0, status="待匹配")
    db.add(stmt)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="bank.statement.create", object_type="bank_statement", object_id=stmt.id, detail={"client": client.name, "rows": len(payload.rows)})
    db.commit()
    db.refresh(stmt)
    return BankStatementOut.model_validate(stmt)


@router.post("/{statement_id}/match", response_model=BankStatementOut)
def match_statement(statement_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = db.query(BankStatement).filter(BankStatement.id == statement_id, BankStatement.tenant_id == tenant_id).first()
    if not stmt:
        raise HTTPException(status_code=404, detail="银行流水不存在")
    rows = [dict(row) for row in (stmt.rows or [])]
    matched = 0
    for row in rows:
        if row.get("matched"):
            matched += 1
            continue
        if str(row.get("direction", "收入")) not in ("收入", "in", "credit"):
            continue
        try:
            amount = round(float(row.get("amount", 0)), 2)
        except (TypeError, ValueError):
            continue
        receivable = db.query(Receivable).filter(Receivable.tenant_id == tenant_id, Receivable.client_id == stmt.client_id, Receivable.status != "已收款").all()
        target = next((item for item in receivable if round(float(item.amount or 0) - float(item.received or 0), 2) == amount), None)
        if not target:
            continue
        receipt = Receipt(tenant_id=tenant_id, receivable_id=target.id, amount=amount, channel="银行流水", remark=str(row.get("summary", "")))
        db.add(receipt)
        target.received = float(target.received or 0) + amount
        target.status = "已收款" if target.received >= float(target.amount or 0) else "部分收款"
        client = db.query(Client).filter(Client.id == stmt.client_id).first()
        if client:
            client.outstanding = max(0, float(client.outstanding or 0) - amount)
        row["matched"] = True
        row["receivableId"] = target.id
        matched += 1
    stmt.rows = rows
    stmt.matched_count = matched
    stmt.status = "已匹配" if matched >= len(rows) and rows else "部分匹配" if matched else "待匹配"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="bank.statement.match", object_type="bank_statement", object_id=stmt.id, detail={"matched": matched})
    db.commit()
    db.refresh(stmt)
    return BankStatementOut.model_validate(stmt)
