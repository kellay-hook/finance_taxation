from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..crypto import decrypt, encrypt, mask
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, Credential, User
from ..schemas import CredentialCreate, CredentialOut, CredentialReveal, CredentialUpdate

router = APIRouter(tags=["credentials"])

def to_out(credential: Credential) -> CredentialOut:
    return CredentialOut(
        id=credential.id, client_id=credential.client_id, biz_type=credential.biz_type,
        login_mode=credential.login_mode, identity=credential.identity,
        account_masked=mask(decrypt(credential.account_cipher)), status=credential.status,
        last_used_at=credential.last_used_at,
    )

def client_or_404(db: Session, tenant_id: str, client_id: str) -> Client:
    client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    return client

@router.get("/clients/{client_id}/credentials", response_model=list[CredentialOut])
def list_credentials(client_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    client_or_404(db, tenant_id, client_id)
    rows = db.query(Credential).filter(Credential.tenant_id == tenant_id, Credential.client_id == client_id).all()
    return [to_out(c) for c in rows]

@router.post("/clients/{client_id}/credentials", response_model=CredentialOut, status_code=201)
def create_credential(client_id: str, payload: CredentialCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = client_or_404(db, tenant_id, client_id)
    credential = Credential(
        tenant_id=tenant_id, client_id=client.id, biz_type=payload.biz_type, login_mode=payload.login_mode,
        identity=payload.identity, account_cipher=encrypt(payload.account), secret_cipher=encrypt(payload.password),
        status=payload.status,
    )
    db.add(credential)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="credential.create", object_type="credential", object_id=credential.id, detail={"client": client.name, "biz_type": payload.biz_type})
    db.commit()
    db.refresh(credential)
    return to_out(credential)

@router.patch("/credentials/{credential_id}", response_model=CredentialOut)
def update_credential(credential_id: str, payload: CredentialUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    credential = db.query(Credential).filter(Credential.id == credential_id, Credential.tenant_id == tenant_id).first()
    if not credential:
        raise HTTPException(status_code=404, detail="登录配置不存在")
    data = payload.model_dump(exclude_unset=True)
    if "account" in data:
        credential.account_cipher = encrypt(data.pop("account"))
    if "password" in data:
        credential.secret_cipher = encrypt(data.pop("password"))
    for field, value in data.items():
        setattr(credential, field, value)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="credential.update", object_type="credential", object_id=credential.id)
    db.commit()
    db.refresh(credential)
    return to_out(credential)

@router.post("/credentials/{credential_id}/reveal", response_model=CredentialReveal)
def reveal_credential(credential_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    credential = db.query(Credential).filter(Credential.id == credential_id, Credential.tenant_id == tenant_id).first()
    if not credential:
        raise HTTPException(status_code=404, detail="登录配置不存在")
    if user.role not in ("tenant_admin", "manager"):
        raise HTTPException(status_code=403, detail="当前角色无权查看明文密码")
    credential.last_used_at = datetime.now(timezone.utc)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="credential.reveal", object_type="credential", object_id=credential.id, detail={"role": user.role})
    db.commit()
    return CredentialReveal(account=decrypt(credential.account_cipher), password=decrypt(credential.secret_cipher))

@router.delete("/credentials/{credential_id}", response_model=dict)
def delete_credential(credential_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    credential = db.query(Credential).filter(Credential.id == credential_id, Credential.tenant_id == tenant_id).first()
    if not credential:
        raise HTTPException(status_code=404, detail="登录配置不存在")
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="credential.delete", object_type="credential", object_id=credential.id)
    db.delete(credential)
    db.commit()
    return {"message": "登录配置已删除"}
