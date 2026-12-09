from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, Contract, User, WorkOrder
from ..schemas import WorkOrderCreate, WorkOrderOut, WorkOrderUpdate

router = APIRouter(prefix="/work-orders", tags=["work-orders"])


@router.get("", response_model=list[WorkOrderOut])
def list_work_orders(status: str | None = None, type: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(WorkOrder).filter(WorkOrder.tenant_id == tenant_id)
    if status:
        query = query.filter(WorkOrder.status == status)
    if type:
        query = query.filter(WorkOrder.type == type)
    return [WorkOrderOut.model_validate(row) for row in query.order_by(WorkOrder.created_at.desc()).all()]


@router.post("", response_model=WorkOrderOut, status_code=201)
def create_work_order(payload: WorkOrderCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    if payload.contract_id:
        contract = db.query(Contract).filter(Contract.id == payload.contract_id, Contract.tenant_id == tenant_id).first()
        if not contract:
            raise HTTPException(status_code=404, detail="合同不存在")
    count = db.query(WorkOrder).filter(WorkOrder.tenant_id == tenant_id).count() + 1
    order = WorkOrder(
        tenant_id=tenant_id,
        contract_id=payload.contract_id,
        client_id=client.id,
        client_name=client.name,
        no=f"WO-{date.today().year}-{count:04d}",
        project=payload.project,
        step="待开始",
        progress=0,
        owner=payload.owner,
        type=payload.type,
        status="待处理",
        due_date=payload.due_date,
        note=payload.note,
    )
    db.add(order)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="work_order.create", object_type="work_order", object_id=order.id, detail={"no": order.no, "client": client.name})
    db.commit()
    db.refresh(order)
    return WorkOrderOut.model_validate(order)


@router.patch("/{order_id}", response_model=WorkOrderOut)
def update_work_order(order_id: str, payload: WorkOrderUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    order = db.query(WorkOrder).filter(WorkOrder.id == order_id, WorkOrder.tenant_id == tenant_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="工单不存在")
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(order, field, value)
    if order.progress >= 100:
        order.progress = 100
        order.status = "已完成"
        order.step = "已完成"
    elif order.status == "已完成" and order.progress < 100:
        order.progress = 100
    order.updated_at = datetime.now(timezone.utc)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="work_order.update", object_type="work_order", object_id=order.id, detail=data)
    db.commit()
    db.refresh(order)
    return WorkOrderOut.model_validate(order)
