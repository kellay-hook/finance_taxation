from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import SupportTicket, User
from ..schemas import SupportTicketCreate, SupportTicketOut, SupportTicketUpdate

router = APIRouter(prefix="/support", tags=["support"])

@router.get("/tickets", response_model=list[SupportTicketOut])
def list_tickets(tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = db.query(SupportTicket).filter(SupportTicket.tenant_id == tenant_id)
    if user.role not in ("tenant_admin", "manager", "platform_admin"):
        query = query.filter(SupportTicket.created_by == user.id)
    return [SupportTicketOut.model_validate(row) for row in query.order_by(SupportTicket.created_at.desc()).all()]

@router.post("/tickets", response_model=SupportTicketOut, status_code=201)
def create_ticket(payload: SupportTicketCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = SupportTicket(tenant_id=tenant_id, subject=payload.subject, content=payload.content, priority=payload.priority, created_by=user.id)
    db.add(row)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="support.ticket.create", object_type="support_ticket", object_id=row.id, detail={"subject": row.subject, "priority": row.priority})
    db.commit()
    db.refresh(row)
    return SupportTicketOut.model_validate(row)

@router.patch("/tickets/{ticket_id}", response_model=SupportTicketOut)
def update_ticket(ticket_id: str, payload: SupportTicketUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.query(SupportTicket).filter(SupportTicket.id == ticket_id, SupportTicket.tenant_id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="工单不存在")
    row.status = payload.status
    row.updated_at = datetime.now(timezone.utc)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="support.ticket.update", object_type="support_ticket", object_id=row.id, detail={"status": row.status})
    db.commit()
    db.refresh(row)
    return SupportTicketOut.model_validate(row)
