import os
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import models  # noqa: F401
from app.database import Base, get_db
from app.main import app
from app.models import Tenant, User
from app.security import hash_password

DB_PATH = Path(__file__).resolve().parent.parent / "test_auth_sessions.db"
if DB_PATH.exists():
    DB_PATH.unlink()
engine = create_engine(f"sqlite:///{DB_PATH.as_posix()}", connect_args={"check_same_thread": False}, future=True)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)
Base.metadata.create_all(bind=engine)

os.environ["ALLOW_LOCAL_RESET"] = "1"
os.environ["AUTH_DEV_MODE"] = "1"
os.environ["MAX_FAILED_LOGIN_ATTEMPTS"] = "5"


def override_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


def make_user(phone: str, password: str = "demo123456", role: str = "tenant_admin") -> None:
    db = TestingSession()
    try:
        tenant = db.query(Tenant).first()
        if not tenant:
            tenant = Tenant(name="认证测试机构", tax_no=f"TEST{phone[-4:]}", plan="专业版", status="active")
            db.add(tenant)
            db.flush()
        user = User(tenant_id=tenant.id, name="认证测试员", phone=phone, password_hash=hash_password(password), role=role, department="管理层", status="active")
        db.add(user)
        db.commit()
    finally:
        db.close()


def test_refresh_rotation_and_session_revocation():
    make_user("13800001111")
    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        login = client.post("/api/v1/auth/login", json={"phone": "13800001111", "password": "demo123456"})
        assert login.status_code == 200, login.text
        body = login.json()
        assert body["sessionId"]
        access = body["accessToken"]
        old_refresh = client.cookies.get("fintax_refresh")
        assert old_refresh

        sessions = client.get("/api/v1/auth/sessions", headers={"Authorization": f"Bearer {access}"})
        assert sessions.status_code == 200, sessions.text
        assert len(sessions.json()) == 1
        assert sessions.json()[0]["current"] is True
        session_id = sessions.json()[0]["id"]

        refreshed = client.post("/api/v1/auth/refresh", json={})
        assert refreshed.status_code == 200, refreshed.text
        new_access = refreshed.json()["accessToken"]
        assert refreshed.json()["sessionId"] != session_id

        reused = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
        assert reused.status_code == 401

        after_reuse = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {new_access}"})
        assert after_reuse.status_code == 401

        # The reuse detection revokes the whole session family.
        relogin = client.post("/api/v1/auth/login", json={"phone": "13800001111", "password": "demo123456"})
        assert relogin.status_code == 200, relogin.text
        token = relogin.json()["accessToken"]
        logout = client.post("/api/v1/auth/logout", json={}, headers={"Authorization": f"Bearer {token}"})
        assert logout.status_code == 200
        me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me.status_code == 401
    app.dependency_overrides.pop(get_db, None)


def test_login_lockout_after_failed_attempts():
    make_user("13800002222", password="correct123")
    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        for _ in range(5):
            response = client.post("/api/v1/auth/login", json={"phone": "13800002222", "password": "wrong123"})
            assert response.status_code == 401
        locked = client.post("/api/v1/auth/login", json={"phone": "13800002222", "password": "correct123"})
        assert locked.status_code == 429
        assert locked.headers.get("retry-after")
    app.dependency_overrides.pop(get_db, None)


def test_forgot_reset_and_change_password():
    make_user("13800003333", password="oldpass123")
    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        forgot = client.post("/api/v1/auth/password/forgot", json={"phone": "13800003333"})
        assert forgot.status_code == 200, forgot.text
        reset_token = forgot.json()["devResetToken"]
        assert reset_token

        reset = client.post("/api/v1/auth/password/reset", json={"token": reset_token, "newPassword": "newpass123"})
        assert reset.status_code == 200, reset.text
        old_login = client.post("/api/v1/auth/login", json={"phone": "13800003333", "password": "oldpass123"})
        assert old_login.status_code == 401
        new_login = client.post("/api/v1/auth/login", json={"phone": "13800003333", "password": "newpass123"})
        assert new_login.status_code == 200, new_login.text
        access = new_login.json()["accessToken"]

        changed = client.post("/api/v1/auth/password/change", json={"currentPassword": "newpass123", "newPassword": "finalpass123"}, headers={"Authorization": f"Bearer {access}"})
        assert changed.status_code == 200, changed.text
        final_login = client.post("/api/v1/auth/login", json={"phone": "13800003333", "password": "finalpass123"})
        assert final_login.status_code == 200, final_login.text
    app.dependency_overrides.pop(get_db, None)
