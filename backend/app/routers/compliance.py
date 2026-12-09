from datetime import date
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, ComplianceTask, User
from ..schemas import ComplianceTaskCreate, ComplianceTaskOut, ComplianceTaskUpdate

router = APIRouter(prefix="/compliance-tasks", tags=["compliance-tasks"])
VALID_TYPES = ("企业汇算清缴", "工商年报")


@router.get("", response_model=list[ComplianceTaskOut])
def list_tasks(type: str | None = None, year: int | None = None, status: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(ComplianceTask).filter(ComplianceTask.tenant_id == tenant_id)
    if type:
        query = query.filter(ComplianceTask.type == type)
    if year:
        query = query.filter(ComplianceTask.year == year)
    if status:
        query = query.filter(ComplianceTask.status == status)
    return [ComplianceTaskOut.model_validate(row) for row in query.order_by(ComplianceTask.created_at.desc()).all()]


@router.post("", response_model=ComplianceTaskOut, status_code=201)
def create_task(payload: ComplianceTaskCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.type not in VALID_TYPES:
        raise HTTPException(status_code=422, detail="任务类型不支持")
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    existing = db.query(ComplianceTask).filter(
        ComplianceTask.tenant_id == tenant_id,
        ComplianceTask.client_id == client.id,
        ComplianceTask.type == payload.type,
        ComplianceTask.year == payload.year,
    ).first()
    if existing:
        return ComplianceTaskOut.model_validate(existing)
    task = ComplianceTask(
        tenant_id=tenant_id,
        client_id=client.id,
        client_name=client.name,
        type=payload.type,
        year=payload.year,
        status="未办理",
        assignee=payload.assignee,
        deadline=payload.deadline,
        note=payload.note,
    )
    db.add(task)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="compliance.create", object_type="compliance_task", object_id=task.id, detail={"type": task.type, "year": task.year, "client": client.name})
    db.commit()
    db.refresh(task)
    return ComplianceTaskOut.model_validate(task)


@router.post("/generate", response_model=dict)
def generate_tasks(type: str, year: int, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if type not in VALID_TYPES:
        raise HTTPException(status_code=422, detail="任务类型不支持")
    clients = db.query(Client).filter(Client.tenant_id == tenant_id, Client.deleted == False, Client.status != "已流失").all()
    created = 0
    for client in clients:
        exists = db.query(ComplianceTask).filter(
            ComplianceTask.tenant_id == tenant_id,
            ComplianceTask.client_id == client.id,
            ComplianceTask.type == type,
            ComplianceTask.year == year,
        ).first()
        if exists:
            continue
        db.add(ComplianceTask(
            tenant_id=tenant_id,
            client_id=client.id,
            client_name=client.name,
            type=type,
            year=year,
            status="未办理",
            assignee=client.advisor or "张敏",
            deadline=date(year + 1, 5, 31) if type == "企业汇算清缴" else date(year + 1, 6, 30),
        ))
        created += 1
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="compliance.generate", object_type="compliance_task", detail={"type": type, "year": year, "created": created})
    db.commit()
    return {"type": type, "year": year, "created": created}


@router.patch("/{task_id}", response_model=ComplianceTaskOut)
def update_task(task_id: str, payload: ComplianceTaskUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    task = db.query(ComplianceTask).filter(ComplianceTask.id == task_id, ComplianceTask.tenant_id == tenant_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="任务不存在")
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(task, field, value)
    if task.status in ("已提交", "已完成") and not task.receipt_no:
        task.receipt_no = f"GW-{date.today().strftime('%Y%m%d')}-{str(uuid4().int)[:5]}"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="compliance.update", object_type="compliance_task", object_id=task.id, detail=data)
    db.commit()
    db.refresh(task)
    return ComplianceTaskOut.model_validate(task)
