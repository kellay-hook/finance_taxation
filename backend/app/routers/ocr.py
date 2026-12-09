from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from ..deps import get_current_user
from ..models import User
from ..ocr import extract_text

router = APIRouter(prefix="/ocr", tags=["ocr"])
MAX_SIZE = 10 * 1024 * 1024


@router.post("/extract")
async def extract(file: UploadFile = File(...), user: User = Depends(get_current_user)):
    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=413, detail="文件不能超过 10MB")
    try:
        result = extract_text(file.filename or "upload.bin", content)
    except ValueError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=422, detail=f"识别失败：{error}") from error
    return {"filename": file.filename, "text": result["text"], "provider": result["provider"], "pages": result["pages"]}
