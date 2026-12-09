from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import FollowUp, Lead, User
from ..schemas import FollowUpCreate, FollowUpOut, LeadCreate, LeadOut, LeadUpdate

router = APIRouter(prefix="/crm", tags=["crm"])

@router.get("/leads", response_model=list[LeadOut])
def list_leads(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Lead).filter(Lead.tenant_id == tenant_id).order_by(Lead.created_at.desc()).all()
    return [LeadOut.model_validate(row) for row in rows]

@router.post("/leads", response_model=LeadOut, status_code=201)
def create_lead(payload: LeadCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = Lead(tenant_id=tenant_id, **payload.model_dump())
    db.add(row)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="crm.lead.create", object_type="lead", object_id=row.id, detail={"name": row.name})
    db.commit()
    db.refresh(row)
    return LeadOut.model_validate(row)

@router.patch("/leads/{lead_id}", response_model=LeadOut)
def update_lead(lead_id: str, payload: LeadUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.query(Lead).filter(Lead.id == lead_id, Lead.tenant_id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="线索不存在")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="crm.lead.update", object_type="lead", object_id=row.id)
    db.commit()
    db.refresh(row)
    return LeadOut.model_validate(row)

@router.delete("/leads/{lead_id}", response_model=dict)
def delete_lead(lead_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.query(Lead).filter(Lead.id == lead_id, Lead.tenant_id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="线索不存在")
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="crm.lead.delete", object_type="lead", object_id=row.id)
    db.delete(row)
    db.commit()
    return {"message": "线索已删除"}

@router.get("/follow-ups", response_model=list[FollowUpOut])
def list_follow_ups(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(FollowUp).filter(FollowUp.tenant_id == tenant_id).order_by(FollowUp.created_at.desc()).all()
    return [FollowUpOut.model_validate(row) for row in rows]

@router.post("/follow-ups", response_model=FollowUpOut, status_code=201)
def create_follow_up(payload: FollowUpCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = payload.model_dump()
    if not data.get("target_name") and data.get("lead_id"):
        lead = db.query(Lead).filter(Lead.id == data["lead_id"], Lead.tenant_id == tenant_id).first()
        if not lead:
            raise HTTPException(status_code=404, detail="线索不存在")
        data["target_name"] = lead.name
    row = FollowUp(tenant_id=tenant_id, **data)
    db.add(row)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="crm.follow_up.create", object_type="follow_up", object_id=row.id, detail={"target": row.target_name})
    db.commit()
    db.refresh(row)
    return FollowUpOut.model_validate(row)
