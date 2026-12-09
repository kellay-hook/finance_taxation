from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, DocIntakeBatch, User
from ..schemas import DocIntakeCreate, DocIntakeOut, DocIntakeUpdate

router = APIRouter(prefix="/doc-intake", tags=["doc-intake"])


@router.get("", response_model=list[DocIntakeOut])
def list_batches(status: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(DocIntakeBatch).filter(DocIntakeBatch.tenant_id == tenant_id)
    if status:
        query = query.filter(DocIntakeBatch.status == status)
    return [DocIntakeOut.model_validate(row) for row in query.order_by(DocIntakeBatch.created_at.desc()).all()]


@router.post("", response_model=DocIntakeOut, status_code=201)
def create_batch(payload: DocIntakeCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    count = db.query(DocIntakeBatch).filter(DocIntakeBatch.tenant_id == tenant_id).count() + 1
    batch = DocIntakeBatch(
        tenant_id=tenant_id,
        client_id=client.id,
        client_name=client.name,
        batch_no=f"BATCH-{date.today().strftime('%Y%m%d')}-{count:02d}",
        method=payload.method,
        count=payload.count,
        handler=payload.handler,
        status="待理票",
        received_at=payload.received_at or date.today(),
        note=payload.note,
    )
    db.add(batch)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="doc_intake.create", object_type="doc_intake", object_id=batch.id, detail={"no": batch.batch_no, "client": client.name})
    db.commit()
    db.refresh(batch)
    return DocIntakeOut.model_validate(batch)


@router.patch("/{batch_id}", response_model=DocIntakeOut)
def update_batch(batch_id: str, payload: DocIntakeUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    batch = db.query(DocIntakeBatch).filter(DocIntakeBatch.id == batch_id, DocIntakeBatch.tenant_id == tenant_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="交票批次不存在")
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(batch, field, value)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="doc_intake.update", object_type="doc_intake", object_id=batch.id, detail=data)
    db.commit()
    db.refresh(batch)
    return DocIntakeOut.model_validate(batch)
