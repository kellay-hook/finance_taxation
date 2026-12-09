import base64
import os
from io import BytesIO

import httpx
from pypdf import PdfReader


def extract_text(filename: str, content: bytes) -> dict:
    lower = (filename or "").lower()
    if lower.endswith(".txt") or lower.endswith(".csv"):
        return {"text": content.decode("utf-8", errors="ignore"), "provider": "plain_text", "pages": 1}
    if lower.endswith(".pdf"):
        reader = PdfReader(BytesIO(content))
        text = "\n".join((page.extract_text() or "") for page in reader.pages)
        if text.strip():
            return {"text": text, "provider": "pypdf", "pages": len(reader.pages)}
        # Scanned PDF: fall through to configured OCR gateway.
    webhook = os.getenv("OCR_WEBHOOK_URL", "").strip()
    if webhook:
        response = httpx.post(
            webhook,
            json={"filename": filename, "contentBase64": base64.b64encode(content).decode("ascii")},
            headers={"Authorization": f"Bearer {os.getenv('OCR_WEBHOOK_TOKEN', '')}"} if os.getenv("OCR_WEBHOOK_TOKEN") else {},
            timeout=float(os.getenv("OCR_WEBHOOK_TIMEOUT", "30")),
        )
        response.raise_for_status()
        body = response.json()
        return {"text": body.get("text", ""), "provider": body.get("provider", "webhook"), "pages": body.get("pages", 0)}
    raise ValueError("图片或扫描件 OCR 未配置；请设置 OCR_WEBHOOK_URL 或上传可复制文字的 PDF/TXT。")
