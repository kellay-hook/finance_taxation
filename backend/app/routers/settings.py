from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import TenantSetting, User
from ..schemas import SettingOut, SettingUpsert

router = APIRouter(prefix="/settings", tags=["settings"])

@router.get("/{key}", response_model=SettingOut)
def get_setting(key: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    row = db.query(TenantSetting).filter(TenantSetting.tenant_id == tenant_id, TenantSetting.key == key).first()
    return SettingOut(key=key, value=row.value if row else {}, updated_at=row.updated_at if row else None)

@router.put("/{key}", response_model=SettingOut)
def put_setting(key: str, payload: SettingUpsert, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.query(TenantSetting).filter(TenantSetting.tenant_id == tenant_id, TenantSetting.key == key).first()
    if not row:
        row = TenantSetting(tenant_id=tenant_id, key=key, value=payload.value)
        db.add(row)
    else:
        row.value = payload.value
        row.updated_at = datetime.now(timezone.utc)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="setting.update", object_type="setting", object_id=row.id, detail={"key": key})
    db.commit()
    db.refresh(row)
    return SettingOut(key=row.key, value=row.value, updated_at=row.updated_at)
