import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import SessionLocal, init_db
from .seed import seed_database
from .routers import accounting, ai, archives, assets, auth, bank, billing, clients, compliance, contacts, contracts, credentials, crm, dashboard, doc_intake, inventory, invoices, migrations, mobile, ocr, org, payroll, platform, reports, risks, settings, shareholders, support, tax, work_orders

@asynccontextmanager
async def lifespan(app: FastAPI):
    if os.getenv("AUTO_CREATE_TABLES", "1") == "1":
        init_db()
    if os.getenv("SEED_DEMO_DATA", "0") == "1":
        db = SessionLocal()
        try:
            seed_database(db)
        finally:
            db.close()
    yield

app = FastAPI(title="财税云台 API", version="0.1.0", lifespan=lifespan)

origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in [auth.router, dashboard.router, clients.router, contracts.router, billing.router, invoices.router, accounting.router, tax.router, risks.router, platform.router, credentials.router, archives.router, ai.router, assets.router, payroll.router, reports.router, contacts.router, shareholders.router, org.router, crm.router, support.router, settings.router, work_orders.router, doc_intake.router, compliance.router, migrations.router, mobile.router, ocr.router, inventory.router, bank.router]:
    app.include_router(router, prefix="/api/v1")

@app.get("/api/v1/health")
def health():
    return {"status": "ok", "service": "fintax-api"}

@app.get("/")
def root():
    return {"name": "财税云台 API", "docs": "/docs", "health": "/api/v1/health"}

