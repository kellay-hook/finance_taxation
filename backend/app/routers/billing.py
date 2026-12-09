from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, Receipt, Receivable, User
from ..schemas import ReceiptCreate, ReceiptOut, ReceivableOut, ReceivableRefund, ReceivableWriteOff

router = APIRouter(tags=["billing"])

@router.get("/receivables", response_model=list[ReceivableOut])
def list_receivables(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Receivable).filter(Receivable.tenant_id == tenant_id).order_by(Receivable.due_date.desc()).all()
    return [ReceivableOut.model_validate(r) for r in rows]

@router.post("/receivables/{receivable_id}/receipts", response_model=ReceiptOut, status_code=201)
def record_receipt(receivable_id: str, payload: ReceiptCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.idempotency_key:
        existing = db.query(Receipt).filter(Receipt.tenant_id == tenant_id, Receipt.idempotency_key == payload.idempotency_key).first()
        if existing:
            return ReceiptOut.model_validate(existing)
    receivable = db.query(Receivable).filter(Receivable.id == receivable_id, Receivable.tenant_id == tenant_id).first()
    if not receivable:
        raise HTTPException(status_code=404, detail="应收不存在")
    remaining = float(receivable.amount) - float(receivable.received or 0)
    if payload.amount > remaining + 0.001:
        raise HTTPException(status_code=422, detail="收款金额超过未收金额")
    receipt = Receipt(
        tenant_id=tenant_id, receivable_id=receivable.id, amount=payload.amount, channel=payload.channel,
        paid_at=payload.paid_at or datetime.now(timezone.utc), idempotency_key=payload.idempotency_key, remark=payload.remark,
    )
    db.add(receipt)
    receivable.received = float(receivable.received or 0) + payload.amount
    receivable.status = "已收款" if receivable.received >= float(receivable.amount) else "部分收款"
    client = db.query(Client).filter(Client.id == receivable.client_id).first()
    if client:
        client.outstanding = max(0, float(client.outstanding or 0) - payload.amount)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="receipt.record", object_type="receivable", object_id=receivable.id, detail={"amount": payload.amount, "channel": payload.channel})
    db.commit()
    db.refresh(receipt)
    return ReceiptOut.model_validate(receipt)

@router.get("/receipts", response_model=list[ReceiptOut])
def list_receipts(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Receipt).filter(Receipt.tenant_id == tenant_id).order_by(Receipt.paid_at.desc()).all()
    return [ReceiptOut.model_validate(r) for r in rows]


@router.post("/receivables/{receivable_id}/write-off", response_model=ReceivableOut)
def write_off_receivable(receivable_id: str, payload: ReceivableWriteOff, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    receivable = db.query(Receivable).filter(Receivable.id == receivable_id, Receivable.tenant_id == tenant_id).first()
    if not receivable:
        raise HTTPException(status_code=404, detail="应收不存在")
    if receivable.status == "已核销":
        return ReceivableOut.model_validate(receivable)
    remaining = max(0.0, float(receivable.amount or 0) - float(receivable.received or 0))
    receivable.received = receivable.amount
    receivable.status = "已核销"
    client = db.query(Client).filter(Client.id == receivable.client_id).first()
    if client:
        client.outstanding = max(0.0, float(client.outstanding or 0) - remaining)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="receivable.write_off", object_type="receivable", object_id=receivable.id, detail={"amount": remaining, "note": payload.note})
    db.commit()
    db.refresh(receivable)
    return ReceivableOut.model_validate(receivable)


@router.post("/receivables/{receivable_id}/refund", response_model=ReceivableOut)
def refund_receivable(receivable_id: str, payload: ReceivableRefund, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    receivable = db.query(Receivable).filter(Receivable.id == receivable_id, Receivable.tenant_id == tenant_id).first()
    if not receivable:
        raise HTTPException(status_code=404, detail="应收不存在")
    if payload.amount <= 0:
        raise HTTPException(status_code=422, detail="退款金额必须大于 0")
    if payload.amount > float(receivable.received or 0) + 0.001:
        raise HTTPException(status_code=422, detail="退款金额不能超过已收金额")
    receivable.received = float(receivable.received or 0) - payload.amount
    receivable.status = "部分收款" if receivable.received > 0 else "已退款"
    receipt = Receipt(tenant_id=tenant_id, receivable_id=receivable.id, amount=-payload.amount, channel="退款", remark=payload.note)
    db.add(receipt)
    client = db.query(Client).filter(Client.id == receivable.client_id).first()
    if client:
        client.outstanding = float(client.outstanding or 0) + payload.amount
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="receivable.refund", object_type="receivable", object_id=receivable.id, detail={"amount": payload.amount, "note": payload.note})
    db.commit()
    db.refresh(receivable)
    return ReceivableOut.model_validate(receivable)
