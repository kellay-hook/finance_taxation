from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, Contract, Receivable, User
from ..schemas import ContractCreate, ContractOut, ContractReject, ContractRenew

router = APIRouter(prefix="/contracts", tags=["contracts"])

@router.get("", response_model=list[ContractOut])
def list_contracts(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Contract).filter(Contract.tenant_id == tenant_id).order_by(Contract.created_at.desc()).all()
    return [ContractOut.model_validate(c) for c in rows]

@router.post("", response_model=ContractOut, status_code=201)
def create_contract(payload: ContractCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    count = db.query(Contract).filter(Contract.tenant_id == tenant_id).count() + 1
    contract = Contract(
        tenant_id=tenant_id, no=f"HT-{payload.start_date.year}-{count:04d}", client_id=client.id,
        service=payload.service, amount=payload.amount, received=0, status="审核中",
        start_date=payload.start_date, end_date=payload.end_date, owner=payload.owner, renew_days=30,
    )
    db.add(contract)
    client.contract_count = (client.contract_count or 0) + 1
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="contract.create", object_type="contract", object_id=contract.id, detail={"no": contract.no, "client": client.name})
    db.commit()
    db.refresh(contract)
    return ContractOut.model_validate(contract)



@router.get("/{contract_id}", response_model=ContractOut)
def get_contract(contract_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    contract = db.query(Contract).filter(Contract.id == contract_id, Contract.tenant_id == tenant_id).first()
    if not contract:
        raise HTTPException(status_code=404, detail="合同不存在")
    return ContractOut.model_validate(contract)

@router.post("/{contract_id}/activate", response_model=ContractOut)
def activate_contract(contract_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    contract = db.query(Contract).filter(Contract.id == contract_id, Contract.tenant_id == tenant_id).first()
    if not contract:
        raise HTTPException(status_code=404, detail="合同不存在")
    if contract.status == "执行中":
        return ContractOut.model_validate(contract)
    contract.status = "执行中"
    monthly = round(float(contract.amount) / 12, 2)
    db.add(Receivable(tenant_id=tenant_id, client_id=contract.client_id, period=date.today().strftime("%Y-%m"), item="代理记账服务费", amount=monthly, received=0, status="待收款", due_date=date.today(), owner=contract.owner))
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="contract.activate", object_type="contract", object_id=contract.id)
    db.commit()
    db.refresh(contract)
    return ContractOut.model_validate(contract)


@router.post("/{contract_id}/renew", response_model=ContractOut, status_code=201)
def renew_contract(contract_id: str, payload: ContractRenew, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    contract = db.query(Contract).filter(Contract.id == contract_id, Contract.tenant_id == tenant_id).first()
    if not contract:
        raise HTTPException(status_code=404, detail="合同不存在")
    count = db.query(Contract).filter(Contract.tenant_id == tenant_id).count() + 1
    renewed = Contract(
        tenant_id=tenant_id, no=f"HT-{payload.start_date.year}-{count:04d}", client_id=contract.client_id,
        service=payload.service or contract.service, amount=payload.amount if payload.amount is not None else contract.amount,
        received=0, status="审核中", start_date=payload.start_date, end_date=payload.end_date,
        owner=payload.owner or contract.owner, renew_days=30,
    )
    db.add(renewed)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="contract.renew", object_type="contract", object_id=renewed.id, detail={"source": contract.no})
    db.commit()
    db.refresh(renewed)
    return ContractOut.model_validate(renewed)


@router.post("/{contract_id}/reject", response_model=ContractOut)
def reject_contract(contract_id: str, payload: ContractReject, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    contract = db.query(Contract).filter(Contract.id == contract_id, Contract.tenant_id == tenant_id).first()
    if not contract:
        raise HTTPException(status_code=404, detail="合同不存在")
    if contract.status not in ("审核中", "待提交"):
        raise HTTPException(status_code=409, detail="当前状态不允许驳回")
    contract.status = "审核不通过"
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="contract.reject", object_type="contract", object_id=contract.id, detail={"reason": payload.reason})
    db.commit()
    db.refresh(contract)
    return ContractOut.model_validate(contract)
