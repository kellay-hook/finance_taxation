from datetime import date
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_tenant_id
from ..models import Client, FilingTask, Invoice, Receipt, Receivable, RiskEvent
from ..schemas import DashboardSummary, DashboardTrendPoint

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

@router.get("/summary", response_model=DashboardSummary)
def summary(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    clients = db.query(Client).filter(Client.tenant_id == tenant_id, Client.deleted == False).all()
    filings = db.query(FilingTask).filter(FilingTask.tenant_id == tenant_id).all()
    risks = db.query(RiskEvent).filter(RiskEvent.tenant_id == tenant_id).all()
    receivables = db.query(Receivable).filter(Receivable.tenant_id == tenant_id).all()
    receipts = db.query(Receipt).filter(Receipt.tenant_id == tenant_id).all()
    invoices = db.query(Invoice).filter(Invoice.tenant_id == tenant_id).all()
    return DashboardSummary(
        service_clients=len(clients),
        monthly_fee=sum(float(c.monthly_fee or 0) for c in clients),
        pending_filings=len([f for f in filings if f.status != "已申报"]),
        open_risks=len([r for r in risks if r.status not in ("已关闭", "已忽略")]),
        outstanding=sum(max(0, float(r.amount or 0) - float(r.received or 0)) for r in receivables),
        invoice_count=len(invoices),
        receipt_total=sum(float(r.amount or 0) for r in receipts),
    )

@router.get("/trend", response_model=list[DashboardTrendPoint])
def trend(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    invoices = db.query(Invoice).filter(Invoice.tenant_id == tenant_id).all()
    receipts = db.query(Receipt).filter(Receipt.tenant_id == tenant_id).all()
    today = date.today()
    months: list[str] = []
    year, month = today.year, today.month
    for _ in range(12):
        months.append(f"{year:04d}-{month:02d}")
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    months.reverse()
    revenue: dict[str, float] = {m: 0.0 for m in months}
    collection: dict[str, float] = {m: 0.0 for m in months}
    for invoice in invoices:
        key = invoice.date.strftime("%Y-%m")
        if key in revenue and invoice.direction == "销项" and invoice.status != "已作废":
            revenue[key] += float(invoice.amount or 0) + float(invoice.tax or 0)
    for receipt in receipts:
        key = receipt.paid_at.strftime("%Y-%m")
        if key in collection:
            collection[key] += float(receipt.amount or 0)
    return [DashboardTrendPoint(month=m, revenue=round(revenue[m], 2), collection=round(collection[m], 2)) for m in months]
