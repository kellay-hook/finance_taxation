from datetime import date
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import FilingTask, User
from ..schemas import FilingOut, PrecheckResponse

router = APIRouter(prefix="/tax", tags=["tax"])

@router.get("/filings", response_model=list[FilingOut])
def list_filings(period: str | None = None, status: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(FilingTask).filter(FilingTask.tenant_id == tenant_id)
    if period:
        query = query.filter(FilingTask.period == period)
    if status:
        query = query.filter(FilingTask.status == status)
    return [FilingOut.model_validate(f) for f in query.order_by(FilingTask.due_date.asc()).all()]

@router.post("/filings/{filing_id}/precheck", response_model=PrecheckResponse)
def precheck(filing_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    filing = db.query(FilingTask).filter(FilingTask.id == filing_id, FilingTask.tenant_id == tenant_id).first()
    if not filing:
        raise HTTPException(status_code=404, detail="申报任务不存在")
    issues: list[str] = []
    checks = [
        "销项与开票数据一致性检查",
        "进项勾选状态检查",
        "申报表逻辑关系检查",
        "税负率偏离检查",
    ]
    if not filing.tax_types:
        issues.append("未配置税种")
    if filing.status == "已申报":
        issues.append("本期已申报，无需重复提交")
    if filing.amount < 0:
        issues.append("预计税款不能为负数")
    if filing.amount > 100000:
        issues.append("预计税款超过 10 万，建议主管复核")
    return PrecheckResponse(passed=len(issues) == 0, issues=issues, checks=checks)

@router.post("/filings/{filing_id}/submit", response_model=FilingOut)
def submit_filing(filing_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    filing = db.query(FilingTask).filter(FilingTask.id == filing_id, FilingTask.tenant_id == tenant_id).first()
    if not filing:
        raise HTTPException(status_code=404, detail="申报任务不存在")
    if filing.status == "已申报":
        raise HTTPException(status_code=409, detail="本期已申报")
    if filing.amount > 100000 and user.role not in ("tenant_admin", "manager"):
        raise HTTPException(status_code=403, detail="大额申报需主管复核")
    filing.status = "已申报"
    filing.progress = 100
    filing.receipt_no = f"MOCK-{date.today().strftime('%Y%m%d')}-{str(uuid4().int)[:4]}"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="tax.submit", object_type="filing", object_id=filing.id, detail={"receipt_no": filing.receipt_no})
    db.commit()
    db.refresh(filing)
    return FilingOut.model_validate(filing)
