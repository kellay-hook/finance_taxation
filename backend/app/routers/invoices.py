from datetime import date
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, Invoice, User
from ..schemas import InvoiceBatchRequest, InvoiceCreate, InvoiceOut

router = APIRouter(prefix="/invoices", tags=["invoices"])

@router.get("", response_model=list[InvoiceOut])
def list_invoices(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Invoice).filter(Invoice.tenant_id == tenant_id).order_by(Invoice.created_at.desc()).all()
    return [InvoiceOut.model_validate(i) for i in rows]

@router.post("", response_model=InvoiceOut, status_code=201)
def create_invoice(payload: InvoiceCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    invoice_no = f"2637200000{str(uuid4().int)[:10]}"
    invoice = Invoice(
        tenant_id=tenant_id, client_id=client.id, no=invoice_no, direction=payload.direction,
        type=payload.type, amount=payload.amount, tax=payload.tax, status="草稿",
        date=payload.date or date.today(), owner=payload.owner,
    )
    db.add(invoice)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="invoice.create", object_type="invoice", object_id=invoice.id, detail={"client": client.name, "amount": payload.amount})
    db.commit()
    db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)

@router.get("/{invoice_id}", response_model=InvoiceOut)
def get_invoice(invoice_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id, Invoice.tenant_id == tenant_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="发票不存在")
    return InvoiceOut.model_validate(invoice)

@router.post("/{invoice_id}/submit", response_model=InvoiceOut)
def submit_invoice(invoice_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id, Invoice.tenant_id == tenant_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="发票不存在")
    if invoice.status in ("已开具", "已红冲", "已作废"):
        raise HTTPException(status_code=409, detail="当前发票状态不允许重复提交")
    invoice.status = "待审批"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="invoice.submit", object_type="invoice", object_id=invoice.id)
    db.commit()
    db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)

@router.post("/{invoice_id}/approve", response_model=InvoiceOut)
def approve_invoice(invoice_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id, Invoice.tenant_id == tenant_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="发票不存在")
    if invoice.status != "待审批":
        raise HTTPException(status_code=409, detail="仅待审批发票可批准")
    if user.role not in ("tenant_admin", "manager"):
        raise HTTPException(status_code=403, detail="当前角色无开票审批权限")
    invoice.status = "已开具"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="invoice.approve", object_type="invoice", object_id=invoice.id)
    db.commit()
    db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)

@router.post("/{invoice_id}/red-flush", response_model=InvoiceOut)
def red_flush_invoice(invoice_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id, Invoice.tenant_id == tenant_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="发票不存在")
    if invoice.status not in ("已开具", "异常"):
        raise HTTPException(status_code=409, detail="仅已开具或异常发票可红冲")
    invoice.status = "已红冲"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="invoice.red_flush", object_type="invoice", object_id=invoice.id)
    db.commit()
    db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)


@router.post("/{invoice_id}/select", response_model=InvoiceOut)
def select_invoice(invoice_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id, Invoice.tenant_id == tenant_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="发票不存在")
    if invoice.direction != "进项":
        raise HTTPException(status_code=422, detail="仅进项发票可勾选")
    if invoice.status in ("已红冲", "已作废"):
        raise HTTPException(status_code=409, detail="该发票状态不允许勾选")
    invoice.status = "已勾选"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="invoice.select", object_type="invoice", object_id=invoice.id)
    db.commit()
    db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)

@router.post("/{invoice_id}/authenticate", response_model=InvoiceOut)
def authenticate_invoice(invoice_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id, Invoice.tenant_id == tenant_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="发票不存在")
    if invoice.direction != "进项":
        raise HTTPException(status_code=422, detail="仅进项发票可认证")
    invoice.status = "已认证"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="invoice.authenticate", object_type="invoice", object_id=invoice.id)
    db.commit()
    db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)

@router.post("/batch-select", response_model=list[InvoiceOut])
def batch_select(payload: InvoiceBatchRequest, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Invoice).filter(Invoice.tenant_id == tenant_id, Invoice.id.in_(payload.ids)).all()
    if not rows:
        raise HTTPException(status_code=404, detail="未找到可勾选发票")
    for invoice in rows:
        if invoice.direction != "进项":
            raise HTTPException(status_code=422, detail="仅进项发票可勾选")
        if invoice.status not in ("已红冲", "已作废"):
            invoice.status = "已勾选"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="invoice.batch_select", object_type="invoice", detail={"ids": payload.ids})
    db.commit()
    return [InvoiceOut.model_validate(row) for row in rows]


@router.post("/{invoice_id}/void", response_model=InvoiceOut)
def void_invoice(invoice_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id, Invoice.tenant_id == tenant_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="发票不存在")
    if invoice.status not in ("待审批", "已开具", "异常"):
        raise HTTPException(status_code=409, detail="当前发票状态不允许作废")
    invoice.status = "已作废"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="invoice.void", object_type="invoice", object_id=invoice.id)
    db.commit()
    db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)
