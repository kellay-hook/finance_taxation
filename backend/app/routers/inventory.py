from datetime import date, datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import Client, InventoryItem, InventoryMovement, User
from ..schemas import InventoryItemCreate, InventoryItemOut, InventoryMovementCreate, InventoryMovementOut

router = APIRouter(prefix="/inventory", tags=["inventory"])


@router.get("/items", response_model=list[InventoryItemOut])
def list_items(client_id: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(InventoryItem).filter(InventoryItem.tenant_id == tenant_id)
    if client_id:
        query = query.filter(InventoryItem.client_id == client_id)
    return [InventoryItemOut.model_validate(row) for row in query.order_by(InventoryItem.updated_at.desc()).all()]


@router.post("/items", response_model=InventoryItemOut, status_code=201)
def create_item(payload: InventoryItemCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    item = InventoryItem(tenant_id=tenant_id, client_id=client.id, client_name=client.name, sku=payload.sku, name=payload.name, unit=payload.unit, quantity=payload.quantity, unit_cost=payload.unit_cost, amount=payload.quantity * payload.unit_cost)
    db.add(item)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="inventory.item.create", object_type="inventory_item", object_id=item.id, detail={"name": item.name})
    db.commit()
    db.refresh(item)
    return InventoryItemOut.model_validate(item)


@router.get("/items/{item_id}/movements", response_model=list[InventoryMovementOut])
def list_movements(item_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    item = db.query(InventoryItem).filter(InventoryItem.id == item_id, InventoryItem.tenant_id == tenant_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="存货不存在")
    return [InventoryMovementOut.model_validate(row) for row in db.query(InventoryMovement).filter(InventoryMovement.item_id == item.id).order_by(InventoryMovement.created_at.desc()).all()]


@router.post("/items/{item_id}/movements", response_model=InventoryMovementOut, status_code=201)
def create_movement(item_id: str, payload: InventoryMovementCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.query(InventoryItem).filter(InventoryItem.id == item_id, InventoryItem.tenant_id == tenant_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="存货不存在")
    if payload.quantity <= 0:
        raise HTTPException(status_code=422, detail="数量必须大于 0")
    if payload.direction not in ("in", "out"):
        raise HTTPException(status_code=422, detail="方向必须为 in 或 out")
    qty = float(item.quantity or 0)
    unit_cost = float(item.unit_cost or 0)
    amount = float(item.amount or 0)
    if payload.direction == "in":
        new_qty = qty + payload.quantity
        new_amount = amount + payload.quantity * payload.unit_cost
        item.quantity = new_qty
        item.amount = new_amount
        item.unit_cost = new_amount / new_qty if new_qty else 0
        movement_cost = payload.unit_cost
        movement_amount = payload.quantity * payload.unit_cost
    else:
        if payload.quantity > qty + 0.0001:
            raise HTTPException(status_code=422, detail="出库数量不能超过库存")
        movement_cost = unit_cost
        movement_amount = payload.quantity * unit_cost
        item.quantity = qty - payload.quantity
        item.amount = max(0, amount - movement_amount)
    item.updated_at = datetime.now(timezone.utc)
    movement = InventoryMovement(tenant_id=tenant_id, item_id=item.id, direction=payload.direction, quantity=payload.quantity, unit_cost=movement_cost, amount=movement_amount, date=payload.date or date.today(), note=payload.note)
    db.add(movement)
    db.flush()
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="inventory.movement.create", object_type="inventory_item", object_id=item.id, detail={"direction": payload.direction, "quantity": payload.quantity, "amount": movement_amount})
    db.commit()
    db.refresh(movement)
    return InventoryMovementOut.model_validate(movement)
