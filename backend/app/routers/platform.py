from datetime import date, datetime, timedelta, timezone
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id, require_roles
from ..models import Bill, Client, Payment, Plan, Subscription, Tenant, User
from ..schemas import BillOut, PaymentOut, PlanOut, PlatformBillOut, PlatformPaymentOut, PlatformTenantCreate, PlatformTenantOut, PlatformUsageOut, SubscriptionCreate, SubscriptionOut, TenantStatusUpdate
from ..security import hash_password

router = APIRouter(prefix="/platform", tags=["platform"])

@router.get("/plans", response_model=list[PlanOut])
def list_plans(db: Session = Depends(get_db)):
    return [PlanOut.model_validate(p) for p in db.query(Plan).order_by(Plan.price.asc()).all()]

@router.get("/subscriptions", response_model=list[SubscriptionOut])
def list_subscriptions(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Subscription).filter(Subscription.tenant_id == tenant_id).order_by(Subscription.started_at.desc()).all()
    return [SubscriptionOut.model_validate(s) for s in rows]

@router.post("/subscriptions", response_model=SubscriptionOut, status_code=201)
def create_subscription(payload: SubscriptionCreate, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    plan = db.get(Plan, payload.plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="套餐不存在")
    now = datetime.now(timezone.utc)
    expires = now + (timedelta(days=365) if payload.cycle == "year" else timedelta(days=30))
    subscription = Subscription(tenant_id=tenant_id, plan_id=plan.id, status="正常", cycle=payload.cycle, started_at=now, expires_at=expires)
    db.add(subscription)
    db.add(Bill(tenant_id=tenant_id, no=f"BILL-{now.strftime('%Y%m%d')}-{str(uuid4().int)[:4]}", period=now.strftime("%Y-%m"), amount=plan.annual_price if payload.cycle == "year" else plan.price, status="待支付", channel="微信支付", due_date=date.today() + timedelta(days=7)))
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="subscription.create", object_type="subscription", object_id=subscription.id, detail={"plan": plan.name, "cycle": payload.cycle})
    db.commit()
    db.refresh(subscription)
    return SubscriptionOut.model_validate(subscription)

@router.get("/bills", response_model=list[BillOut])
def list_bills(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Bill).filter(Bill.tenant_id == tenant_id).order_by(Bill.due_date.desc()).all()
    return [BillOut.model_validate(b) for b in rows]

@router.post("/bills/{bill_id}/pay", response_model=PaymentOut, status_code=201)
def pay_bill(bill_id: str, channel: str = "微信支付", tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    bill = db.query(Bill).filter(Bill.id == bill_id, Bill.tenant_id == tenant_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="账单不存在")
    if bill.status == "已支付":
        existing = db.query(Payment).filter(Payment.bill_id == bill.id).order_by(Payment.paid_at.desc()).first()
        if existing:
            return PaymentOut.model_validate(existing)
    payment = Payment(tenant_id=tenant_id, bill_id=bill.id, channel=channel, provider_ref=f"PAY-{uuid4().hex[:16]}", amount=bill.amount, status="成功", paid_at=datetime.now(timezone.utc))
    db.add(payment)
    bill.status = "已支付"
    bill.channel = channel
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="bill.pay", object_type="bill", object_id=bill.id, detail={"amount": float(bill.amount), "channel": channel})
    db.commit()
    db.refresh(payment)
    return PaymentOut.model_validate(payment)

@router.get("/payments", response_model=list[PaymentOut])
def list_payments(tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    rows = db.query(Payment).filter(Payment.tenant_id == tenant_id).order_by(Payment.paid_at.desc()).all()
    return [PaymentOut.model_validate(p) for p in rows]


@router.get("/tenants", response_model=list[PlatformTenantOut])
def list_platform_tenants(user: User = Depends(require_roles("platform_admin")), db: Session = Depends(get_db)):
    rows = db.query(Tenant).order_by(Tenant.created_at.desc()).all()
    result = []
    for tenant in rows:
        clients = db.query(Client).filter(Client.tenant_id == tenant.id, Client.deleted == False).count()
        staff = db.query(User).filter(User.tenant_id == tenant.id, User.role != "client_owner").count()
        plan = db.query(Plan).filter(Plan.name == tenant.plan).first()
        owner = db.query(User).filter(User.tenant_id == tenant.id, User.role == "tenant_admin").first()
        result.append(PlatformTenantOut(
            id=tenant.id, name=tenant.name, plan=tenant.plan, clients=clients, staff=staff,
            status=tenant.status, mrr=float(plan.price) if plan and tenant.status == "active" else 0,
            expires_at=tenant.expires_at, owner=owner.name if owner else "—",
        ))
    return result

@router.post("/tenants", response_model=PlatformTenantOut, status_code=201)
def create_platform_tenant(payload: PlatformTenantCreate, user: User = Depends(require_roles("platform_admin")), db: Session = Depends(get_db)):
    if db.query(Tenant).filter(Tenant.tax_no == payload.tax_no).first():
        raise HTTPException(status_code=409, detail="机构税号已存在")
    if db.query(User).filter(User.phone == payload.owner_phone).first():
        raise HTTPException(status_code=409, detail="管理员手机号已存在")
    tenant = Tenant(name=payload.name, tax_no=payload.tax_no, plan=payload.plan, status="active", expires_at=date.today() + timedelta(days=365))
    db.add(tenant)
    db.flush()
    db.add(User(tenant_id=tenant.id, name=payload.owner_name, phone=payload.owner_phone, password_hash=hash_password(payload.password), role="tenant_admin", department="管理层"))
    plan = db.query(Plan).filter(Plan.name == payload.plan).first()
    if plan:
        now = datetime.now(timezone.utc)
        db.add(Subscription(tenant_id=tenant.id, plan_id=plan.id, status="正常", cycle="month", started_at=now, expires_at=now + timedelta(days=365)))
    audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="platform.tenant.create", object_type="tenant", object_id=tenant.id, detail={"name": tenant.name, "plan": tenant.plan})
    db.commit()
    return PlatformTenantOut(id=tenant.id, name=tenant.name, plan=tenant.plan, clients=0, staff=1, status=tenant.status, mrr=float(plan.price) if plan else 0, expires_at=tenant.expires_at, owner=payload.owner_name)

@router.post("/tenants/{tenant_id}/status", response_model=PlatformTenantOut)
def update_tenant_status(tenant_id: str, payload: TenantStatusUpdate, user: User = Depends(require_roles("platform_admin")), db: Session = Depends(get_db)):
    tenant = db.get(Tenant, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="租户不存在")
    tenant.status = payload.status
    db.query(User).filter(User.tenant_id == tenant.id).update({"status": "active" if payload.status != "suspended" else "disabled"})
    audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="platform.tenant.status", object_type="tenant", object_id=tenant.id, detail={"status": payload.status})
    db.commit()
    clients = db.query(Client).filter(Client.tenant_id == tenant.id, Client.deleted == False).count()
    staff = db.query(User).filter(User.tenant_id == tenant.id, User.role != "client_owner").count()
    plan = db.query(Plan).filter(Plan.name == tenant.plan).first()
    owner = db.query(User).filter(User.tenant_id == tenant.id, User.role == "tenant_admin").first()
    return PlatformTenantOut(id=tenant.id, name=tenant.name, plan=tenant.plan, clients=clients, staff=staff, status=tenant.status, mrr=float(plan.price) if plan and tenant.status == "active" else 0, expires_at=tenant.expires_at, owner=owner.name if owner else "—")

@router.get("/usage", response_model=list[PlatformUsageOut])
def platform_usage(user: User = Depends(require_roles("platform_admin")), db: Session = Depends(get_db)):
    result = []
    for tenant in db.query(Tenant).order_by(Tenant.created_at.desc()).all():
        plan = db.query(Plan).filter(Plan.name == tenant.plan).first()
        result.append(PlatformUsageOut(
            tenant_id=tenant.id, tenant_name=tenant.name, plan=tenant.plan,
            clients=db.query(Client).filter(Client.tenant_id == tenant.id, Client.deleted == False).count(),
            staff=db.query(User).filter(User.tenant_id == tenant.id, User.role != "client_owner").count(),
            client_quota=plan.client_quota if plan else 0,
            staff_quota=plan.staff_quota if plan else 0,
        ))
    return result


@router.get("/admin/bills", response_model=list[PlatformBillOut])
def admin_list_bills(user: User = Depends(require_roles("platform_admin")), db: Session = Depends(get_db)):
    rows = db.query(Bill, Tenant).join(Tenant, Bill.tenant_id == Tenant.id).order_by(Bill.due_date.desc()).all()
    return [PlatformBillOut(id=bill.id, no=bill.no, tenant_id=bill.tenant_id, tenant_name=tenant.name, period=bill.period, amount=float(bill.amount or 0), status=bill.status, channel=bill.channel, due_date=bill.due_date) for bill, tenant in rows]

@router.post("/admin/bills/{bill_id}/pay", response_model=PlatformPaymentOut, status_code=201)
def admin_pay_bill(bill_id: str, channel: str = "微信支付", user: User = Depends(require_roles("platform_admin")), db: Session = Depends(get_db)):
    bill = db.get(Bill, bill_id)
    if not bill:
        raise HTTPException(status_code=404, detail="账单不存在")
    tenant = db.get(Tenant, bill.tenant_id)
    if bill.status == "已支付":
        existing = db.query(Payment).filter(Payment.bill_id == bill.id).order_by(Payment.paid_at.desc()).first()
        if existing:
            return PlatformPaymentOut(id=existing.id, bill_id=existing.bill_id, tenant_id=existing.tenant_id, tenant_name=tenant.name if tenant else "—", channel=existing.channel, provider_ref=existing.provider_ref, amount=float(existing.amount or 0), status=existing.status, paid_at=existing.paid_at)
    payment = Payment(tenant_id=bill.tenant_id, bill_id=bill.id, channel=channel, provider_ref=f"PAY-{uuid4().hex[:16]}", amount=bill.amount, status="成功", paid_at=datetime.now(timezone.utc))
    db.add(payment)
    bill.status = "已支付"
    bill.channel = channel
    audit(db, tenant_id=user.tenant_id, actor_id=user.id, action="platform.bill.pay", object_type="bill", object_id=bill.id, detail={"tenant": bill.tenant_id, "amount": float(bill.amount or 0), "channel": channel})
    db.commit()
    db.refresh(payment)
    return PlatformPaymentOut(id=payment.id, bill_id=payment.bill_id, tenant_id=payment.tenant_id, tenant_name=tenant.name if tenant else "—", channel=payment.channel, provider_ref=payment.provider_ref, amount=float(payment.amount or 0), status=payment.status, paid_at=payment.paid_at)

@router.get("/admin/payments", response_model=list[PlatformPaymentOut])
def admin_list_payments(user: User = Depends(require_roles("platform_admin")), db: Session = Depends(get_db)):
    rows = db.query(Payment, Tenant).join(Tenant, Payment.tenant_id == Tenant.id).order_by(Payment.paid_at.desc()).all()
    return [PlatformPaymentOut(id=payment.id, bill_id=payment.bill_id, tenant_id=payment.tenant_id, tenant_name=tenant.name, channel=payment.channel, provider_ref=payment.provider_ref, amount=float(payment.amount or 0), status=payment.status, paid_at=payment.paid_at) for payment, tenant in rows]
