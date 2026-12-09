import base64
import hashlib
from cryptography.fernet import Fernet
from .security import SECRET_KEY

_key = base64.urlsafe_b64encode(hashlib.sha256(SECRET_KEY.encode("utf-8")).digest())
_fernet = Fernet(_key)

def encrypt(value: str) -> str:
    return _fernet.encrypt(value.encode("utf-8")).decode("ascii")

def decrypt(value: str) -> str:
    return _fernet.decrypt(value.encode("ascii")).decode("utf-8")

def mask(value: str) -> str:
    if not value:
        return ""
    if len(value) <= 6:
        return value[:1] + "***"
    return value[:4] + "****" + value[-4:]
