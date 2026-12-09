"""Create a tenant and its first administrator.

Usage:
    python create_admin.py --tenant-name "某某财税" --tenant-tax-no 9113... \
      --name "管理员" --phone 13900000000 --password "change-me"
"""
import argparse
from app.database import SessionLocal, init_db
from app.models import Tenant, User
from app.security import hash_password

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--tenant-name", required=True)
    parser.add_argument("--tenant-tax-no", required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--phone", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--role", choices=["tenant_admin", "platform_admin"], default="tenant_admin")
    args = parser.parse_args()

    init_db()
    db = SessionLocal()
    try:
        tenant = db.query(Tenant).filter(Tenant.tax_no == args.tenant_tax_no).first()
        if not tenant:
            tenant = Tenant(name=args.tenant_name, tax_no=args.tenant_tax_no, plan="专业版", status="active")
            db.add(tenant)
            db.flush()
        user = db.query(User).filter(User.phone == args.phone).first()
        if user:
            raise SystemExit("该手机号已存在")
        db.add(User(tenant_id=tenant.id, name=args.name, phone=args.phone, password_hash=hash_password(args.password), role=args.role, department="管理层"))
        db.commit()
        print(f"created tenant={tenant.name} admin={args.name} phone={args.phone}")
    finally:
        db.close()

if __name__ == "__main__":
    main()
