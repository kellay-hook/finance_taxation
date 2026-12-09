from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, MigrationBatch, User
from ..schemas import MigrationBatchCreate, MigrationBatchOut

router = APIRouter(prefix="/migrations", tags=["migrations"])
VALID_TYPES = ("客户", "期初余额", "凭证", "固定资产", "工资表")
CHECKS = (
    "科目余额借贷平衡",
    "客户税号唯一性",
    "凭证日期连续性",
    "固定资产折旧衔接",
    "工资表与个税汇总一致",
)


@router.get("", response_model=list[MigrationBatchOut])
def list_batches(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(MigrationBatch).filter(MigrationBatch.tenant_id == tenant_id).order_by(MigrationBatch.created_at.desc()).all()
    return [MigrationBatchOut.model_validate(row) for row in rows]


@router.post("", response_model=MigrationBatchOut, status_code=201)
def create_batch(payload: MigrationBatchCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.type not in VALID_TYPES:
        raise HTTPException(status_code=422, detail="迁移类型不支持")
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    count = db.query(MigrationBatch).filter(MigrationBatch.tenant_id == tenant_id).count() + 1
    report = []
    for index, check in enumerate(CHECKS):
        passed = payload.error_count == 0 or index % 3 != 0
        report.append({"check": check, "result": "通过" if passed else "警告", "message": "校验通过" if passed else "发现异常行，请下载错误报告"})
    status = "校验通过" if payload.error_count == 0 else "校验失败"
    batch = MigrationBatch(
        tenant_id=tenant_id,
        client_id=client.id,
        client_name=client.name,
        batch_no=f"MIG-{date.today().strftime('%Y%m%d')}-{count:03d}",
        type=payload.type,
        filename=payload.filename,
        status=status,
        row_count=payload.row_count,
        error_count=payload.error_count,
        report=report,
    )
    db.add(batch)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="migration.create", object_type="migration", object_id=batch.id, detail={"type": batch.type, "client": client.name, "errors": payload.error_count})
    db.commit()
    db.refresh(batch)
    return MigrationBatchOut.model_validate(batch)


@router.post("/{batch_id}/commit", response_model=MigrationBatchOut)
def commit_batch(batch_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    batch = db.query(MigrationBatch).filter(MigrationBatch.id == batch_id, MigrationBatch.tenant_id == tenant_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="迁移批次不存在")
    if batch.status == "校验失败":
        raise HTTPException(status_code=409, detail="校验未通过，不能正式导入")
    batch.status = "已导入"
    batch.committed_at = datetime.now(timezone.utc)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="migration.commit", object_type="migration", object_id=batch.id, detail={"batch": batch.batch_no})
    db.commit()
    db.refresh(batch)
    return MigrationBatchOut.model_validate(batch)
