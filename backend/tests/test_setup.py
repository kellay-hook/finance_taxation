import os
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import models  # noqa: F401
from app.database import Base, get_db
from app.main import app

DB_PATH = Path(__file__).resolve().parent.parent / 'test_first_run.db'
if DB_PATH.exists():
    DB_PATH.unlink()
engine = create_engine(f"sqlite:///{DB_PATH.as_posix()}", connect_args={"check_same_thread": False}, future=True)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)
Base.metadata.create_all(bind=engine)

def override_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()

os.environ['ALLOW_LOCAL_RESET'] = '1'

def test_empty_database_setup_and_local_reset():
    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        status = client.get('/api/v1/auth/setup-status')
        assert status.status_code == 200
        assert status.json()['initialized'] is False

        setup = client.post('/api/v1/auth/setup', json={
            'tenantName': '首次初始化机构', 'tenantTaxNo': '91130402FIRST001',
            'adminName': '首次管理员', 'adminPhone': '13900008888', 'adminPassword': 'FirstPass123!',
        })
        assert setup.status_code == 201, setup.text
        session = setup.json()
        assert session['accessToken']
        assert session['tenant']['name'] == '首次初始化机构'

        me = client.get('/api/v1/auth/me', headers={'Authorization': f"Bearer {session['accessToken']}"})
        assert me.status_code == 200
        assert me.json()['user']['phone'] == '13900008888'

        status_after = client.get('/api/v1/auth/setup-status')
        assert status_after.json()['initialized'] is True

        reset = client.post('/api/v1/auth/local-reset', json={'adminPhone': '13900008888', 'adminPassword': 'ResetPass123!'})
        assert reset.status_code == 200, reset.text
        login = client.post('/api/v1/auth/login', json={'phone': '13900008888', 'password': 'ResetPass123!'})
        assert login.status_code == 200, login.text
        quick = client.post('/api/v1/auth/local-admin-session')
        assert quick.status_code == 200, quick.text
        assert quick.json()['user']['role'] == 'tenant_admin'
        assert quick.json()['accessToken']

    app.dependency_overrides.pop(get_db, None)
    engine.dispose()
    if DB_PATH.exists():
        DB_PATH.unlink()
