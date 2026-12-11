import hashlib
import hmac
import time

from app.core.config import settings
from fastapi import HTTPException, Request, status


async def verify_request(request: Request) -> bytes:
    """Verify the inter-service signature over method, path, timestamp and body hash."""
    timestamp = request.headers.get("x-guc-timestamp", "")
    signature = request.headers.get("x-guc-signature", "")
    try:
        sent_at = int(timestamp)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid service signature"
        ) from None

    if abs(int(time.time()) - sent_at) > 300:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Expired service signature"
        )

    body = await request.body()
    body_hash = hashlib.sha256(body).hexdigest()
    signed = f"{request.method}|{request.url.path}|{timestamp}|{body_hash}".encode(
        "ascii"
    )
    expected = hmac.new(
        settings.service_hmac_secret.encode(), signed, hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(expected, signature.lower()):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid service signature"
        )
    return body
