"""Start a fresh seeded API for Playwright. Test-only, bound to localhost:8001."""
import os
from pathlib import Path

root = Path(__file__).resolve().parent
db_path = root / 'e2e.db'
if db_path.exists():
    db_path.unlink()

os.environ['DATABASE_URL'] = f"sqlite:///{db_path.as_posix()}"
os.environ['SEED_DEMO_DATA'] = '0'
os.environ['ALLOW_LOCAL_RESET'] = '1'
os.environ['APP_ENV'] = 'development'
os.environ['AI_PROVIDER'] = 'disabled'
os.environ['AI_ALLOW_FALLBACK'] = '0'

from app.database import Base, SessionLocal, engine  # noqa: E402
from app import models  # noqa: F401,E402
from app.seed import seed_database  # noqa: E402

Base.metadata.create_all(bind=engine)
db = SessionLocal()
try:
    seed_database(db)
finally:
    db.close()

import uvicorn  # noqa: E402

if __name__ == '__main__':
    uvicorn.run('app.main:app', host='127.0.0.1', port=8001, log_level='warning')
