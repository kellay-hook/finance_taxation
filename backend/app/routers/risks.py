from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, Contract, FilingTask, Receivable, RiskEvent, TenantSetting, User
from ..schemas import RiskHandle, RiskOut

router = APIRouter(prefix="/risks", tags=["risks"])

@router.get("", response_model=list[RiskOut])
def list_risks(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(RiskEvent).filter(RiskEvent.tenant_id == tenant_id).order_by(RiskEvent.created_at.desc()).all()
    return [RiskOut.model_validate(r) for r in rows]

@router.post("/{risk_id}/handle", response_model=RiskOut)
def handle_risk(risk_id: str, payload: RiskHandle, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    risk = db.query(RiskEvent).filter(RiskEvent.id == risk_id, RiskEvent.tenant_id == tenant_id).first()
    if not risk:
        raise HTTPException(status_code=404, detail="风险事件不存在")
    risk.status = payload.status
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="risk.handle", object_type="risk", object_id=risk.id, detail={"status": payload.status, "note": payload.note})
    db.commit()
    db.refresh(risk)
    return RiskOut.model_validate(risk)


@router.post("/scan", response_model=dict)
def scan_risks(tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    clients = db.query(Client).filter(Client.tenant_id == tenant_id, Client.deleted == False).all()
    receivables = db.query(Receivable).filter(Receivable.tenant_id == tenant_id).all()
    setting = db.query(TenantSetting).filter(TenantSetting.tenant_id == tenant_id, TenantSetting.key == "risk:rules").first()
    rule_map = {}
    if setting and isinstance(setting.value, dict):
        for rule in setting.value.get("rules", []):
            if isinstance(rule, dict) and rule.get("code"):
                rule_map[rule["code"]] = rule

    def enabled(code: str) -> bool:
        return bool(rule_map.get(code, {}).get("enabled", True))

    def threshold(code: str, default: int) -> int:
        try:
            return int(rule_map.get(code, {}).get("threshold", default))
        except (TypeError, ValueError):
            return default

    contract_days = threshold("R-021", 30)
    completeness_min = threshold("R-035", 50)
    overdue_days = threshold("R-026", 30)
    filing_days = threshold("R-040", 7)
    created = 0
    today = date.today()

    def exists(client_id: str, risk_type: str) -> bool:
        return db.query(RiskEvent).filter(
            RiskEvent.tenant_id == tenant_id,
            RiskEvent.client_id == client_id,
            RiskEvent.type == risk_type,
            RiskEvent.status.in_(("待处理", "处理中")),
        ).first() is not None

    def add(client: Client, risk_type: str, level: str, description: str) -> None:
        nonlocal created
        if exists(client.id, risk_type):
            return
        db.add(RiskEvent(
            tenant_id=tenant_id,
            client_id=client.id,
            client_name=client.name,
            type=risk_type,
            level=level,
            status="待处理",
            description=description,
            owner=client.advisor or "张敏",
        ))
        created += 1

    for client in clients:
        client_receivables = [row for row in receivables if row.client_id == client.id and float(row.amount or 0) - float(row.received or 0) > 0]
        if enabled("R-026") and client_receivables:
            oldest = max((today - row.due_date).days for row in client_receivables)
            if oldest >= overdue_days:
                amount = sum(float(row.amount or 0) - float(row.received or 0) for row in client_receivables)
                add(client, "服务费欠费", "高" if amount >= 2000 or oldest >= 60 else "中", f"逾期 {oldest} 天，未收服务费 {amount:.2f} 元，阈值 {overdue_days} 天。")
        if enabled("R-035") and (client.completeness or 0) < completeness_min:
            add(client, "服务档案完整度不足", "低", f"服务档案完整度 {client.completeness}%，低于规则阈值 {completeness_min}%。")
        if enabled("R-021"):
            contract = db.query(Contract).filter(Contract.tenant_id == tenant_id, Contract.client_id == client.id, Contract.status == "执行中").order_by(Contract.end_date.asc()).first()
            if contract and contract.end_date <= today + timedelta(days=contract_days):
                add(client, "合同即将到期", "中", f"合同 {contract.no} 将于 {contract.end_date} 到期，规则阈值为 {contract_days} 天。")
        if enabled("R-040"):
            filing = db.query(FilingTask).filter(FilingTask.tenant_id == tenant_id, FilingTask.client_id == client.id, FilingTask.status != "已申报").order_by(FilingTask.due_date.asc()).first()
            if filing and filing.due_date <= today + timedelta(days=filing_days):
                add(client, "申报临期未完成", "高", f"{filing.period} 申报任务尚未完成，截止 {filing.due_date}，规则阈值为 {filing_days} 天。")

    audit(db, tenant_id=tenant_id, actor_id=user.id, action="risk.scan", object_type="risk", detail={"created": created, "clients": len(clients), "rules": list(rule_map.keys())})
    db.commit()
    return {"created": created, "scanned": len(clients)}
