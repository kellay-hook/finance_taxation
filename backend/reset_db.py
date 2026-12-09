"""Reset the local SQLite database and reseed demo data.

Stop the backend before running:
    python reset_db.py
"""
from app.database import Base, SessionLocal, engine
from app import models  # noqa: F401
from app.seed import seed_database

def main() -> None:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    print("Database reset and reseeded.")

if __name__ == "__main__":
    main()
