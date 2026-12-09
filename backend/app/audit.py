from sqlalchemy.orm import Session
from .models import AuditLog

def audit(db: Session, *, tenant_id: str, actor_id: str, action: str, object_type: str = "", object_id: str = "", detail: dict | None = None) -> None:
    db.add(AuditLog(tenant_id=tenant_id, actor_id=actor_id, action=action, object_type=object_type, object_id=object_id, detail=detail or {}))
