import hashlib
import hmac
import time
from urllib.parse import quote
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session
from ..audit import audit
from ..database import get_db
from ..deps import get_current_user, get_tenant_id
from ..models import ArchiveDocument, ArchiveVersion, Client, User
from ..schemas import ArchiveOut, ArchiveVersionOut
from ..security import SECRET_KEY
from ..storage import storage

router = APIRouter(prefix="/archives", tags=["archives"])
MAX_SIZE = 10 * 1024 * 1024

def doc_or_404(db: Session, tenant_id: str, document_id: str) -> ArchiveDocument:
    document = db.query(ArchiveDocument).filter(ArchiveDocument.id == document_id, ArchiveDocument.tenant_id == tenant_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="档案不存在")
    return document

def binary_response(content: bytes, filename: str) -> Response:
    return Response(content=content, media_type="application/octet-stream", headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}"})

@router.get("", response_model=list[ArchiveOut])
def list_archives(client_id: str | None = None, category: str | None = None, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    query = db.query(ArchiveDocument).filter(ArchiveDocument.tenant_id == tenant_id)
    if client_id:
        query = query.filter(ArchiveDocument.client_id == client_id)
    if category:
        query = query.filter(ArchiveDocument.category == category)
    rows = query.order_by(ArchiveDocument.created_at.desc()).all()
    return [ArchiveOut.model_validate(row) for row in rows]

@router.post("/upload", response_model=ArchiveOut, status_code=201)
async def upload_archive(
    file: UploadFile = File(...),
    client_id: str = Form(...),
    category: str = Form("其他"),
    expiry: str = Form(""),
    tenant_id: str = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    client = db.query(Client).filter(Client.id == client_id, Client.tenant_id == tenant_id, Client.deleted == False).first()
    if not client:
        raise HTTPException(status_code=404, detail="客户不存在")
    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=413, detail="文件不能超过 10MB")
    safe_name = file.filename or "upload.bin"
    object_key = storage.save(tenant_id, client.id, safe_name, content, file.content_type or "application/octet-stream")
    document = ArchiveDocument(
        tenant_id=tenant_id, client_id=client.id, client_name=client.name, category=category,
        name=safe_name, object_key=object_key, size_bytes=len(content), expiry=expiry, uploader=user.name, current_version=1,
    )
    db.add(document)
    db.flush()
    db.add(ArchiveVersion(tenant_id=tenant_id, document_id=document.id, version=1, object_key=object_key, size_bytes=len(content), uploader=user.name, note="初始版本"))
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="archive.upload", object_type="archive", object_id=document.id, detail={"name": safe_name, "size": len(content), "storage": storage.mode})
    db.commit()
    db.refresh(document)
    return ArchiveOut.model_validate(document)

@router.get("/{document_id}/versions", response_model=list[ArchiveVersionOut])
def list_versions(document_id: str, tenant_id: str = Depends(get_tenant_id), db: Session = Depends(get_db)):
    doc_or_404(db, tenant_id, document_id)
    rows = db.query(ArchiveVersion).filter(ArchiveVersion.tenant_id == tenant_id, ArchiveVersion.document_id == document_id).order_by(ArchiveVersion.version.desc()).all()
    return [ArchiveVersionOut.model_validate(row) for row in rows]

@router.post("/{document_id}/versions", response_model=ArchiveVersionOut, status_code=201)
async def upload_version(document_id: str, file: UploadFile = File(...), note: str = Form(""), tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = doc_or_404(db, tenant_id, document_id)
    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=413, detail="文件不能超过 10MB")
    version = (document.current_version or 1) + 1
    object_key = storage.save(tenant_id, document.client_id, file.filename or document.name, content, file.content_type or "application/octet-stream")
    row = ArchiveVersion(tenant_id=tenant_id, document_id=document.id, version=version, object_key=object_key, size_bytes=len(content), uploader=user.name, note=note)
    db.add(row)
    document.current_version = version
    document.object_key = object_key
    document.size_bytes = len(content)
    document.name = file.filename or document.name
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="archive.version.upload", object_type="archive", object_id=document.id, detail={"version": version, "size": len(content), "storage": storage.mode})
    db.commit()
    db.refresh(row)
    return ArchiveVersionOut.model_validate(row)

@router.get("/{document_id}/download")
def download_archive(document_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = doc_or_404(db, tenant_id, document_id)
    try:
        content = storage.load(document.object_key)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="文件不存在")
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="archive.download", object_type="archive", object_id=document.id)
    db.commit()
    return binary_response(content, document.name)

@router.get("/{document_id}/versions/{version}/download")
def download_version(document_id: str, version: int, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = doc_or_404(db, tenant_id, document_id)
    row = db.query(ArchiveVersion).filter(ArchiveVersion.tenant_id == tenant_id, ArchiveVersion.document_id == document_id, ArchiveVersion.version == version).first()
    if not row:
        raise HTTPException(status_code=404, detail="版本不存在")
    try:
        content = storage.load(row.object_key)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="文件不存在")
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="archive.version.download", object_type="archive", object_id=document.id, detail={"version": version})
    db.commit()
    return binary_response(content, f"v{version}_{document.name}")

@router.delete("/{document_id}", response_model=dict)
def delete_archive(document_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = doc_or_404(db, tenant_id, document_id)
    versions = db.query(ArchiveVersion).filter(ArchiveVersion.tenant_id == tenant_id, ArchiveVersion.document_id == document_id).all()
    for row in versions:
        storage.delete(row.object_key)
        db.delete(row)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="archive.delete", object_type="archive", object_id=document.id)
    db.delete(document)
    db.commit()
    return {"message": "档案已删除"}


def presign_signature(document_id: str, expires: int) -> str:
    return hmac.new(SECRET_KEY.encode("utf-8"), f"{document_id}:{expires}".encode("utf-8"), hashlib.sha256).hexdigest()


@router.post("/{document_id}/presign")
def presign_archive(document_id: str, tenant_id: str = Depends(get_tenant_id), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = doc_or_404(db, tenant_id, document_id)
    expires = int(time.time()) + 300
    s3_url = storage.presign(document.object_key, 300)
    if s3_url:
        audit(db, tenant_id=tenant_id, actor_id=user.id, action="archive.presign", object_type="archive", object_id=document.id, detail={"mode": "s3"})
        db.commit()
        return {"url": s3_url, "expiresIn": 300, "mode": "s3"}
    signature = presign_signature(document.id, expires)
    audit(db, tenant_id=tenant_id, actor_id=user.id, action="archive.presign", object_type="archive", object_id=document.id, detail={"mode": "local"})
    db.commit()
    return {"url": f"/api/v1/archives/{document.id}/download-public?expires={expires}&sig={signature}", "expiresIn": 300, "mode": "local"}


@router.get("/{document_id}/download-public")
def download_public(document_id: str, expires: int = Query(...), sig: str = Query(...), db: Session = Depends(get_db)):
    if expires < int(time.time()):
        raise HTTPException(status_code=403, detail="签名已过期")
    if not hmac.compare_digest(sig, presign_signature(document_id, expires)):
        raise HTTPException(status_code=403, detail="签名无效")
    document = db.query(ArchiveDocument).filter(ArchiveDocument.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="档案不存在")
    try:
        content = storage.load(document.object_key)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="文件不存在")
    audit(db, tenant_id=document.tenant_id, actor_id="presign", action="archive.download.presigned", object_type="archive", object_id=document.id)
    db.commit()
    return binary_response(content, document.name)
