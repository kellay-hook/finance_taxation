import os
from pathlib import Path
import pytest

DB_PATH = Path(__file__).resolve().parent.parent / "test_fintax.db"
if DB_PATH.exists():
    DB_PATH.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{DB_PATH.as_posix()}"
os.environ["SECRET_KEY"] = "test-secret-key-with-at-least-32-bytes-long!!"
os.environ["SEED_DEMO_DATA"] = "1"
os.environ["AI_PROVIDER"] = "disabled"
os.environ["AI_ALLOW_FALLBACK"] = "0"

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402

@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client

@pytest.fixture(scope="session")
def token(client: TestClient) -> str:
    response = client.post("/api/v1/auth/login", json={"phone": "13630806810", "password": "demo123456"})
    assert response.status_code == 200, response.text
    return response.json()["accessToken"]

@pytest.fixture(scope="session")
def headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}", "X-Tenant-Id": "t1"}
