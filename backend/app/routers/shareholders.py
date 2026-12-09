from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..crypto import decrypt, encrypt, mask
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, Shareholder, User
from ..schemas import ShareholderCreate, ShareholderOut, ShareholderUpdate

router = APIRouter(tags=["shareholders"])

def get_client(db: Session, tenant_id: str, client_id: str) -> Client:
    client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    return client

def to_out(row: Shareholder) -> ShareholderOut:
    return ShareholderOut(
        id=row.id, client_id=row.client_id, name=row.name, shareholder_type=row.shareholder_type,
        id_type=row.id_type, id_no_masked=mask(decrypt(row.id_no_cipher)) if row.id_no_cipher else "—",
        contribution=float(row.contribution or 0), share_ratio=float(row.share_ratio or 0), is_beneficiary=row.is_beneficiary,
    )

@router.get("/clients/{client_id}/shareholders", response_model=list[ShareholderOut])
def list_shareholders(client_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    get_client(db, tenant_id, client_id)
    rows = db.query(Shareholder).filter(Shareholder.tenant_id == tenant_id, Shareholder.client_id == client_id).order_by(Shareholder.created_at.asc()).all()
    return [to_out(row) for row in rows]

@router.post("/clients/{client_id}/shareholders", response_model=ShareholderOut, status_code=201)
def create_shareholder(client_id: str, payload: ShareholderCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = get_client(db, tenant_id, client_id)
    data = payload.model_dump()
    id_no = data.pop("id_no", "")
    row = Shareholder(tenant_id=tenant_id, client_id=client_id, id_no_cipher=encrypt(id_no) if id_no else "", **data)
    db.add(row)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="shareholder.create", object_type="shareholder", object_id=row.id, detail={"client": client.name, "name": row.name})
    db.commit()
    db.refresh(row)
    return to_out(row)

@router.patch("/shareholders/{shareholder_id}", response_model=ShareholderOut)
def update_shareholder(shareholder_id: str, payload: ShareholderUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.query(Shareholder).filter(Shareholder.id == shareholder_id, Shareholder.tenant_id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="股东不存在")
    data = payload.model_dump(exclude_unset=True)
    if "id_no" in data:
        id_no = data.pop("id_no")
        row.id_no_cipher = encrypt(id_no) if id_no else ""
    for field, value in data.items():
        setattr(row, field, value)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="shareholder.update", object_type="shareholder", object_id=row.id)
    db.commit()
    db.refresh(row)
    return to_out(row)

@router.delete("/shareholders/{shareholder_id}", response_model=dict)
def delete_shareholder(shareholder_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.query(Shareholder).filter(Shareholder.id == shareholder_id, Shareholder.tenant_id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="股东不存在")
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="shareholder.delete", object_type="shareholder", object_id=row.id)
    db.delete(row)
    db.commit()
    return {"message": "股东已删除"}
