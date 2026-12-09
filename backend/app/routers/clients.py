from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, ClientBusinessProfile, ClientServiceProfile, Contract, Receivable, RiskEvent, User
from ..schemas import BusinessProfileOut, BusinessProfileUpdate, Client360, ClientCreate, ClientOut, ClientUpdate, ContractOut, ReceivableOut, RiskOut, ServiceProfileOut, ServiceProfileUpdate

router = APIRouter(prefix="/clients", tags=["clients"])

def get_client_or_404(db: Session, tenant_id: str, client_id: str) -> Client:
    client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    return client

@router.get("", response_model=list[ClientOut])
def list_clients(q: str | None = Query(default=None), status: str | None = Query(default=None), tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(Client).filter(Client.tenant_id == tenant_id, Client.deleted == False)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(Client.name.ilike(like), Client.tax_no.ilike(like), Client.contact.ilike(like)))
    if status:
        query = query.filter(Client.status == status)
    return [ClientOut.model_validate(c) for c in query.order_by(Client.created_at.desc()).all()]

@router.post("", response_model=ClientOut, status_code=201)
def create_client(payload: ClientCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tax_no = payload.tax_no.strip()
    if tax_no and db.query(Client).filter(Client.tenant_id == tenant_id, Client.tax_no == tax_no, Client.deleted == False).first():
        raise HTTPException(status_code=409, detail="客户税号已存在")
    if not tax_no:
        tax_no = f"PENDING-{date.today().strftime('%Y%m%d')}-{db.query(Client).filter(Client.tenant_id == tenant_id).count() + 1:03d}"
    client = Client(
        tenant_id=tenant_id, name=payload.name.strip(), tax_no=tax_no, taxpayer_type=payload.taxpayer_type,
        industry=payload.industry, region=payload.region, advisor=payload.advisor, level="B", status="服务中",
        contact=payload.contact, phone=payload.phone, tags=["新客户"], completeness=32, contract_count=0,
        monthly_fee=0, outstanding=0, credential_count=0, last_login="—", created_at=date.today(),
    )
    db.add(client)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.create", object_type="client", object_id=client.id, detail={"name": client.name})
    db.commit()
    db.refresh(client)
    return ClientOut.model_validate(client)

@router.get("/recycle", response_model=list[ClientOut])
def list_recycle(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Client).filter(Client.tenant_id == tenant_id, Client.deleted == True).order_by(Client.created_at.desc()).all()
    return [ClientOut.model_validate(c) for c in rows]


@router.post("/{client_id}/restore", response_model=ClientOut)
def restore_client(client_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == True).first()
    if not client:
        raise HTTPException(status_code=404, detail="回收站中不存在该客户")
    client.deleted = False
    client.status = "服务中"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.restore", object_type="client", object_id=client.id)
    db.commit()
    db.refresh(client)
    return ClientOut.model_validate(client)


@router.delete("/{client_id}/purge", response_model=dict)
def purge_client(client_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == True).first()
    if not client:
        raise HTTPException(status_code=404, detail="回收站中不存在该客户")
    if db.query(Contract).filter(Contract.tenant_id == tenant_id, Contract.client_id == client_id).count() > 0:
        raise HTTPException(status_code=409, detail="该客户仍有合同，不能彻底删除")
    if db.query(Receivable).filter(Receivable.tenant_id == tenant_id, Receivable.client_id == client_id).count() > 0:
        raise HTTPException(status_code=409, detail="该客户仍有应收，不能彻底删除")
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.purge", object_type="client", object_id=client.id, detail={"name": client.name})
    db.delete(client)
    db.commit()
    return {"message": "客户已彻底删除"}


@router.post("/{client_id}/churn-request", response_model=ClientOut)
def request_churn(client_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    client.status = "流失预警"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.churn_request", object_type="client", object_id=client.id)
    db.commit()
    db.refresh(client)
    return ClientOut.model_validate(client)


@router.post("/{client_id}/churn", response_model=ClientOut)
def confirm_churn(client_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    client.status = "已流失"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.churn", object_type="client", object_id=client.id)
    db.commit()
    db.refresh(client)
    return ClientOut.model_validate(client)


@router.post("/{client_id}/restore-service", response_model=ClientOut)
def restore_service(client_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    client.status = "服务中"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.restore_service", object_type="client", object_id=client.id)
    db.commit()
    db.refresh(client)
    return ClientOut.model_validate(client)


@router.get("/{client_id}", response_model=ClientOut)
def get_client(client_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    return ClientOut.model_validate(get_client_or_404(db, tenant_id, client_id))

@router.patch("/{client_id}", response_model=ClientOut)
def update_client(client_id: str, payload: ClientUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(client, field, value)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.update", object_type="client", object_id=client.id)
    db.commit()
    db.refresh(client)
    return ClientOut.model_validate(client)

@router.delete("/{client_id}", response_model=dict)
def delete_client(client_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    client.deleted = True
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.delete", object_type="client", object_id=client.id)
    db.commit()
    return {"message": "客户已移入回收站"}

@router.get("/{client_id}/360", response_model=Client360)
def client_360(client_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    contracts = db.query(Contract).filter(Contract.tenant_id == tenant_id, Contract.client_id == client_id).all()
    receivables = db.query(Receivable).filter(Receivable.tenant_id == tenant_id, Receivable.client_id == client_id).all()
    risks = db.query(RiskEvent).filter(RiskEvent.tenant_id == tenant_id, RiskEvent.client_id == client_id).all()
    return Client360(
        client=ClientOut.model_validate(client),
        contracts=[ContractOut.model_validate(c).model_dump(by_alias=True) for c in contracts],
        receivables=[ReceivableOut.model_validate(r).model_dump(by_alias=True) for r in receivables],
        risks=[RiskOut.model_validate(r).model_dump(by_alias=True) for r in risks],
        completeness=client.completeness,
    )


SERVICE_FIELDS = (
    "industry", "actualAddress", "mainContact", "sealLocation", "licenseLocation",
    "handoverStatus", "businessAccount", "cloudAccount", "specialRequirements",
    "abnormalNotes", "otherNotes", "warehouseCheck", "bankCheck", "specialAccounting",
    "otherFinance", "differentialTax", "socialRequirement", "iitRequirement",
    "specialTax", "taxBureau", "taxOfficer", "invoiceTypes", "needAgencyInvoice",
    "handoverMethod", "invoiceRequirement", "otherInvoice",
)


@router.get("/{client_id}/service-profile", response_model=ServiceProfileOut)
def get_service_profile(client_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    profile = db.query(ClientServiceProfile).filter(ClientServiceProfile.tenant_id == tenant_id, ClientServiceProfile.client_id == client.id).first()
    if not profile:
        return ServiceProfileOut(client_id=client.id, data={}, completeness=0, updated_at=None)
    return ServiceProfileOut(client_id=client.id, data=profile.data or {}, completeness=profile.completeness, updated_at=profile.updated_at)


@router.put("/{client_id}/service-profile", response_model=ServiceProfileOut)
def update_service_profile(client_id: str, payload: ServiceProfileUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    data = payload.data or {}
    filled = sum(1 for key in SERVICE_FIELDS if str(data.get(key, "")).strip())
    completeness = round(filled / len(SERVICE_FIELDS) * 100)
    profile = db.query(ClientServiceProfile).filter(ClientServiceProfile.tenant_id == tenant_id, ClientServiceProfile.client_id == client.id).first()
    if not profile:
        profile = ClientServiceProfile(tenant_id=tenant_id, client_id=client.id, data=data)
        db.add(profile)
    else:
        profile.data = data
    profile.completeness = completeness
    from datetime import datetime, timezone
    profile.updated_at = datetime.now(timezone.utc)
    client.completeness = completeness
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.service_profile.update", object_type="client", object_id=client.id, detail={"completeness": completeness})
    db.commit()
    db.refresh(profile)
    return ServiceProfileOut(client_id=client.id, data=profile.data, completeness=profile.completeness, updated_at=profile.updated_at)


@router.get("/{client_id}/business-profile", response_model=BusinessProfileOut)
def get_business_profile(client_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    profile = db.query(ClientBusinessProfile).filter(ClientBusinessProfile.tenant_id == tenant_id, ClientBusinessProfile.client_id == client.id).first()
    if not profile:
        return BusinessProfileOut(client_id=client.id, data={}, updated_at=None)
    return BusinessProfileOut(client_id=client.id, data=profile.data or {}, updated_at=profile.updated_at)


@router.put("/{client_id}/business-profile", response_model=BusinessProfileOut)
def update_business_profile(client_id: str, payload: BusinessProfileUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = get_client_or_404(db, tenant_id, client_id)
    data = payload.data or {}
    profile = db.query(ClientBusinessProfile).filter(ClientBusinessProfile.tenant_id == tenant_id, ClientBusinessProfile.client_id == client.id).first()
    if not profile:
        profile = ClientBusinessProfile(tenant_id=tenant_id, client_id=client.id, data=data)
        db.add(profile)
    else:
        profile.data = data
    from datetime import datetime, timezone
    profile.updated_at = datetime.now(timezone.utc)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="client.business_profile.update", object_type="client", object_id=client.id)
    db.commit()
    db.refresh(profile)
    return BusinessProfileOut(client_id=client.id, data=profile.data, updated_at=profile.updated_at)
