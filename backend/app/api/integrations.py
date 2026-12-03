import hashlib
import hmac
import json
import logging
import time

from fastapi import APIRouter, Depends, Request
from fastapi.concurrency import run_in_threadpool

from app.core.errors import AppError
from app.core.dependencies import require_admin
from app.core.config import get_settings
from sqlalchemy.orm import Session

from app.database.database import SessionLocal, get_db
from app.database.models import User
from app.schemas.common import ok
from app.services import nexus_sync

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/integrations/nexusauth", tags=["integrations"])


@router.get("")
def nexusauth_status(_: User = Depends(require_admin)):
    """Whether employees sync from nexusAuth, and how the last sync went."""
    return ok(nexus_sync.status())


@router.post("/sync")
def nexusauth_sync_now(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    """Run the nexusAuth employee sync now."""
    if not get_settings().nexus_enabled:
        raise AppError(409, "NEXUSAUTH_NOT_CONFIGURED",
                       "Core sync is not set up. Add CORE_BASE_URL (or NEXUSAUTH_URL) and CORE_CLIENT_ID / CORE_CLIENT_SECRET.")
    nexus_sync.run_sync(lambda: db)
    return ok(nexus_sync.status())


# ------------------------------------------------------------------ Core webhook --
core_router = APIRouter(prefix="/integrations/core", tags=["integrations"])
WEBHOOK_MAX_AGE_SECONDS = 300


def verify_core_signature(raw_body: bytes, timestamp: str | None, signature: str | None,
                          now: float | None = None) -> bool:
    """Core signs HMAC-SHA256(secret, f"{timestamp}.{body}") as `sha256=<hex>` (same check as Renew)."""
    secret = get_settings().core_webhook_secret
    if not secret or not timestamp or not signature:
        return False
    try:
        if abs((now or time.time()) - int(timestamp)) > WEBHOOK_MAX_AGE_SECONDS:
            return False
    except ValueError:
        return False
    expected = "sha256=" + hmac.new(secret.encode(), f"{timestamp}.".encode() + raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


@core_router.post("/webhook")
async def core_webhook(request: Request):
    """Core's signed change notice (employee.* events). The employee is copied at once."""
    raw = await request.body()
    s = get_settings()
    if not (s.core_webhook_secret and s.nexus_enabled):
        raise AppError(404, "NOT_ENABLED", "Core webhooks are not enabled.")
    if not verify_core_signature(raw, request.headers.get("x-nexus-timestamp"), request.headers.get("x-nexus-signature")):
        raise AppError(401, "INVALID_SIGNATURE", "Invalid signature.")
    try:
        event = json.loads(raw)
    except ValueError:
        raise AppError(400, "BAD_BODY", "Body is not JSON.") from None
    if (event.get("resource_type") or "").lower() != "employee" or not str(event.get("resource_id") or "").isdigit():
        return ok({"status": "ignored"})
    try:
        report = await run_in_threadpool(nexus_sync.sync_one_employee, SessionLocal, int(event["resource_id"]))
    except nexus_sync.NexusAuthError as exc:
        # Core retries failed deliveries.
        logger.warning("Core webhook %s could not be applied: %s", event.get("event_id"), exc)
        raise AppError(503, "CORE_UNREACHABLE", "Nexus Core not reachable.") from None
    return ok({"status": "ok", "created": report.created, "updated": report.updated,
               "deactivated": report.deactivated, "problems": report.problems})
