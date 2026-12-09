from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, MobileActivation, User
from ..schemas import MobileActivationOut, MobileBatchRequest

router = APIRouter(prefix="/mobile-activations", tags=["mobile"])


def _row(client: Client, activation: MobileActivation | None) -> MobileActivationOut:
    return MobileActivationOut(
        client_id=client.id,
        client_name=client.name,
        contact=client.contact or "",
        status=activation.status if activation else "未开通",
        activated_at=activation.activated_at if activation else None,
        last_login_at=activation.last_login_at if activation else None,
        activated_by=activation.activated_by if activation else "",
    )


@router.get("", response_model=list[MobileActivationOut])
def list_activations(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    clients = db.query(Client).filter(Client.tenant_id == tenant_id, Client.deleted == False).order_by(Client.name.asc()).all()
    activations = {row.client_id: row for row in db.query(MobileActivation).filter(MobileActivation.tenant_id == tenant_id).all()}
    return [_row(client, activations.get(client.id)) for client in clients]


@router.post("/{client_id}/activate", response_model=MobileActivationOut)
def activate(client_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    activation = db.query(MobileActivation).filter(MobileActivation.tenant_id == tenant_id, MobileActivation.client_id == client.id).first()
    if not activation:
        activation = MobileActivation(tenant_id=tenant_id, client_id=client.id, client_name=client.name)
        db.add(activation)
    activation.status = "已开通"
    activation.activated_at = activation.activated_at or datetime.now(timezone.utc)
    activation.activated_by = user.name
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="mobile.activate", object_type="mobile_activation", object_id=activation.id, detail={"client": client.name})
    db.commit()
    db.refresh(activation)
    return _row(client, activation)


@router.post("/{client_id}/deactivate", response_model=MobileActivationOut)
def deactivate(client_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    activation = db.query(MobileActivation).filter(MobileActivation.tenant_id == tenant_id, MobileActivation.client_id == client.id).first()
    if not activation:
        return _row(client, None)
    activation.status = "未开通"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="mobile.deactivate", object_type="mobile_activation", object_id=activation.id, detail={"client": client.name})
    db.commit()
    db.refresh(activation)
    return _row(client, activation)


@router.post("/batch-activate", response_model=dict)
def batch_activate(payload: MobileBatchRequest, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    activated = 0
    for client_id in payload.client_ids:
        client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
        if not client:
            continue
        activation = db.query(MobileActivation).filter(MobileActivation.tenant_id == tenant_id, MobileActivation.client_id == client.id).first()
        if not activation:
            activation = MobileActivation(tenant_id=tenant_id, client_id=client.id, client_name=client.name)
            db.add(activation)
        activation.status = "已开通"
        activation.activated_at = activation.activated_at or datetime.now(timezone.utc)
        activation.activated_by = user.name
        activated += 1
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="mobile.batch_activate", object_type="mobile_activation", detail={"activated": activated})
    db.commit()
    return {"activated": activated}
