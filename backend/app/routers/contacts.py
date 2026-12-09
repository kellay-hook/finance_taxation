from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, ClientContact, User
from ..schemas import ClientContactCreate, ClientContactOut, ClientContactUpdate

router = APIRouter(tags=["contacts"])

def get_client(db: Session, tenant_id: str, client_id: str) -> Client:
    client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    return client

@router.get("/clients/{client_id}/contacts", response_model=list[ClientContactOut])
def list_contacts(client_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    get_client(db, tenant_id, client_id)
    rows = db.query(ClientContact).filter(ClientContact.tenant_id == tenant_id, ClientContact.client_id == client_id).order_by(ClientContact.created_at.asc()).all()
    return [ClientContactOut.model_validate(row) for row in rows]

@router.post("/clients/{client_id}/contacts", response_model=ClientContactOut, status_code=201)
def create_contact(client_id: str, payload: ClientContactCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = get_client(db, tenant_id, client_id)
    if payload.is_default:
        db.query(ClientContact).filter(ClientContact.tenant_id == tenant_id, ClientContact.client_id == client_id).update({"is_default": False})
    contact = ClientContact(tenant_id=tenant_id, client_id=client_id, **payload.model_dump())
    db.add(contact)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="contact.create", object_type="client_contact", object_id=contact.id, detail={"client": client.name, "name": contact.name})
    db.commit()
    db.refresh(contact)
    return ClientContactOut.model_validate(contact)

@router.patch("/client-contacts/{contact_id}", response_model=ClientContactOut)
def update_contact(contact_id: str, payload: ClientContactUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    contact = db.query(ClientContact).filter(ClientContact.id == contact_id, ClientContact.tenant_id == tenant_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="联系人不存在")
    data = payload.model_dump(exclude_unset=True)
    if data.get("is_default"):
        db.query(ClientContact).filter(ClientContact.tenant_id == tenant_id, ClientContact.client_id == contact.client_id).update({"is_default": False})
    for field, value in data.items():
        setattr(contact, field, value)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="contact.update", object_type="client_contact", object_id=contact.id)
    db.commit()
    db.refresh(contact)
    return ClientContactOut.model_validate(contact)

@router.delete("/client-contacts/{contact_id}", response_model=dict)
def delete_contact(contact_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    contact = db.query(ClientContact).filter(ClientContact.id == contact_id, ClientContact.tenant_id == tenant_id).first()
    if not contact:
        raise HTTPException(status_code=404, detail="联系人不存在")
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="contact.delete", object_type="client_contact", object_id=contact.id)
    db.delete(contact)
    db.commit()
    return {"message": "联系人已删除"}
