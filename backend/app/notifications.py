import os

import httpx


def send_sms(phone: str, template: str, params: dict) -> bool:
    """Send SMS through a configurable gateway webhook.

    The gateway is intentionally vendor-neutral: set SMS_WEBHOOK_URL to an
    internal service that maps the template to Aliyun/Tencent/other providers.
    Without configuration this returns False and the caller falls back to the
    development reset token.
    """
    url = os.getenv("SMS_WEBHOOK_URL", "").strip()
    if not url:
        return False
    token = os.getenv("SMS_WEBHOOK_TOKEN", "").strip()
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    response = httpx.post(
        url,
        json={"phone": phone, "template": template, "params": params},
        headers=headers,
        timeout=float(os.getenv("SMS_WEBHOOK_TIMEOUT", "5")),
    )
    response.raise_for_status()
    return True
