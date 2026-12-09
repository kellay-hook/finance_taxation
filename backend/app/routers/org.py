import secrets
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id, require_roles
from ..models import AuditLog, Client, CustomRole, User
from ..schemas import AuditLogOut, CustomRoleCreate, CustomRoleOut, CustomRoleUpdate, DepartmentOut, MemberCreate, MemberOut, MemberUpdate, RoleStatOut
from ..security import hash_password

router = APIRouter(prefix="/org", tags=["organization"])

ROLE_NAMES = {
    "tenant_admin": "租户管理员", "manager": "主管", "accountant": "记账会计",
    "tax_filer": "报税会计", "advisor": "服务顾问", "invoice_clerk": "开票员",
    "platform_admin": "平台运营",
}

def to_member(db: Session, user: User) -> MemberOut:
    clients = db.query(Client).filter(Client.tenant_id == user.tenant_id, Client.advisor == user.name, Client.deleted == False).count()
    return MemberOut(id=user.id, name=user.name, phone=user.phone, department=user.department, role=user.role, status=user.status, clients=clients, created_at=user.created_at)

@router.get("/members", response_model=list[MemberOut])
def list_members(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(User).filter(User.tenant_id == tenant_id).order_by(User.created_at.asc()).all()
    return [to_member(db, row) for row in rows]

@router.post("/members", response_model=MemberOut, status_code=201)
def create_member(payload: MemberCreate, tenant_id: str = Depends(get_tenant_id), current: User = Depends(require_roles("tenant_admin", "manager")), db: Session = Depends(get_db)):
    if db.query(User).filter(User.phone == payload.phone).first():
        raise HTTPException(status_code=409, detail="手机号已存在")
    row = User(tenant_id=tenant_id, name=payload.name, phone=payload.phone, password_hash=hash_password(payload.password), department=payload.department, role=payload.role, status="active")
    db.add(row)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=current.id, action="org.member.create", object_type="user", object_id=row.id, detail={"name": row.name, "role": row.role})
    db.commit()
    db.refresh(row)
    return to_member(db, row)

@router.patch("/members/{member_id}", response_model=MemberOut)
def update_member(member_id: str, payload: MemberUpdate, tenant_id: str = Depends(get_tenant_id), current: User = Depends(require_roles("tenant_admin", "manager")), db: Session = Depends(get_db)):
    row = db.query(User).filter(User.id == member_id, User.tenant_id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="成员不存在")
    data = payload.model_dump(exclude_unset=True)
    if "phone" in data and db.query(User).filter(User.phone == data["phone"], User.id != member_id).first():
        raise HTTPException(status_code=409, detail="手机号已存在")
    for field, value in data.items():
        setattr(row, field, value)
    audit(db, tenant_id=tenant_id, actor_id=current.id, action="org.member.update", object_type="user", object_id=row.id)
    db.commit()
    db.refresh(row)
    return to_member(db, row)

@router.post("/members/{member_id}/reset-password", response_model=dict)
def reset_password(member_id: str, password: str | None = None, tenant_id: str = Depends(get_tenant_id), current: User = Depends(require_roles("tenant_admin")), db: Session = Depends(get_db)):
    row = db.query(User).filter(User.id == member_id, User.tenant_id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="成员不存在")
    temporary_password = password or secrets.token_urlsafe(9)
    if len(temporary_password) < 6:
        raise HTTPException(status_code=422, detail="密码至少 6 位")
    row.password_hash = hash_password(temporary_password)
    audit(db, tenant_id=tenant_id, actor_id=current.id, action="org.member.reset_password", object_type="user", object_id=row.id)
    db.commit()
    return {"message": "密码已重置", "temporaryPassword": temporary_password}

@router.get("/departments", response_model=list[DepartmentOut])
def list_departments(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(User).filter(User.tenant_id == tenant_id).all()
    counts: dict[str, int] = {}
    for row in rows:
        counts[row.department or "未分配"] = counts.get(row.department or "未分配", 0) + 1
    return [DepartmentOut(name=name, count=count) for name, count in sorted(counts.items())]

@router.get("/roles", response_model=list[RoleStatOut])
def list_roles(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(User).filter(User.tenant_id == tenant_id).all()
    counts: dict[str, int] = {}
    for row in rows:
        counts[row.role] = counts.get(row.role, 0) + 1
    return [RoleStatOut(role=role, name=ROLE_NAMES.get(role, role), count=count) for role, count in sorted(counts.items())]

@router.get("/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(limit: int = 100, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    limit = max(1, min(limit, 500))
    rows = db.query(AuditLog, User).outerjoin(User, AuditLog.actor_id == User.id).filter(AuditLog.tenant_id == tenant_id).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        AuditLogOut(id=log.id, actor_name=user.name if user else "系统", action=log.action, object_type=log.object_type, object_id=log.object_id, detail=log.detail or {}, created_at=log.created_at)
        for log, user in rows
    ]


@router.get("/custom-roles", response_model=list[CustomRoleOut])
def list_custom_roles(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(CustomRole).filter(CustomRole.tenant_id == tenant_id).order_by(CustomRole.created_at.asc()).all()
    return [CustomRoleOut.model_validate(row) for row in rows]


@router.post("/custom-roles", response_model=CustomRoleOut, status_code=201)
def create_custom_role(payload: CustomRoleCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(require_roles("tenant_admin", "manager")), db: Session = Depends(get_db)):
    if db.query(CustomRole).filter(CustomRole.tenant_id == tenant_id, CustomRole.name == payload.name).first():
        raise HTTPException(status_code=409, detail="角色名称已存在")
    role = CustomRole(tenant_id=tenant_id, name=payload.name, description=payload.description, permissions=payload.permissions, status=payload.status)
    db.add(role)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="role.create", object_type="custom_role", object_id=role.id, detail={"name": role.name})
    db.commit()
    db.refresh(role)
    return CustomRoleOut.model_validate(role)


@router.patch("/custom-roles/{role_id}", response_model=CustomRoleOut)
def update_custom_role(role_id: str, payload: CustomRoleUpdate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(require_roles("tenant_admin", "manager")), db: Session = Depends(get_db)):
    role = db.query(CustomRole).filter(CustomRole.id == role_id, CustomRole.tenant_id == tenant_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="角色不存在")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(role, field, value)
    from datetime import datetime, timezone
    role.updated_at = datetime.now(timezone.utc)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="role.update", object_type="custom_role", object_id=role.id)
    db.commit()
    db.refresh(role)
    return CustomRoleOut.model_validate(role)


@router.delete("/custom-roles/{role_id}", response_model=dict)
def delete_custom_role(role_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(require_roles("tenant_admin", "manager")), db: Session = Depends(get_db)):
    role = db.query(CustomRole).filter(CustomRole.id == role_id, CustomRole.tenant_id == tenant_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="角色不存在")
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="role.delete", object_type="custom_role", object_id=role.id, detail={"name": role.name})
    db.delete(role)
    db.commit()
    return {"message": "角色已删除"}
