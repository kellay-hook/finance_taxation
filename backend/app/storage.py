import os
from pathlib import Path
from uuid import uuid4
import boto3

class Storage:
    def __init__(self) -> None:
        self.local_root = Path(__file__).resolve().parents[1] / "uploads"
        self.endpoint = os.getenv("S3_ENDPOINT", "")
        self.bucket = os.getenv("S3_BUCKET", "fintax")
        self.access_key = os.getenv("S3_ACCESS_KEY", "")
        self.secret_key = os.getenv("S3_SECRET_KEY", "")
        self.region = os.getenv("S3_REGION", "us-east-1")
        self.client = None
        if self.endpoint and self.access_key and self.secret_key:
            self.client = boto3.client(
                "s3", endpoint_url=self.endpoint, aws_access_key_id=self.access_key,
                aws_secret_access_key=self.secret_key, region_name=self.region,
            )

    @property
    def mode(self) -> str:
        return "s3" if self.client else "local"

    def save(self, tenant_id: str, client_id: str, filename: str, content: bytes, content_type: str = "application/octet-stream") -> str:
        safe_name = Path(filename or "upload.bin").name
        key = f"{tenant_id}/{client_id}/{uuid4().hex}_{safe_name}"
        if self.client:
            self.client.put_object(Bucket=self.bucket, Key=key, Body=content, ContentType=content_type)
        else:
            target = self.local_root / key
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
        return key

    def load(self, key: str) -> bytes:
        if self.client:
            response = self.client.get_object(Bucket=self.bucket, Key=key)
            return response["Body"].read()
        path = self.local_root / key
        if not path.exists():
            raise FileNotFoundError(key)
        return path.read_bytes()



    def presign(self, key: str, expires: int = 300) -> str | None:
        if not self.client:
            return None
        return self.client.generate_presigned_url(
            "get_object",
            Params={"Bucket": self.bucket, "Key": key},
            ExpiresIn=expires,
        )

    def delete(self, key: str) -> None:
        if self.client:
            self.client.delete_object(Bucket=self.bucket, Key=key)
            return
        path = self.local_root / key
        if path.exists():
            path.unlink()

storage = Storage()
