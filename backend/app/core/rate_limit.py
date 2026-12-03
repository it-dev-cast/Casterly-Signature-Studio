"""Per-IP rate limits (Phase B, CAS-IT-SIG-2026-001). In memory, per process.

Generous on purpose: the whole office reaches the server from one public address. The client
address is X-Real-IP / the last X-Forwarded-For hop set by the Coolify proxy, else the socket peer.
"""
from __future__ import annotations

import threading
import time
from collections import deque

from fastapi.responses import JSONResponse

from app.core.observability import current_request_id

# (path prefix, requests per minute). First match wins.
RULES: tuple[tuple[str, int], ...] = (
    ("/api/auth/login", 30),
    ("/api/auth/sso/exchange", 60),
    ("/api/v1/auth/login", 30),
    ("/api/v1/auth/sso/exchange", 60),
    ("/api/integrations/core/webhook", 600),
    ("/api/outlook/", 600),
    ("/banner/", 1200),
    ("/setup/", 300),
)

_hits: dict[tuple[str, str], deque] = {}
_lock = threading.Lock()


def client_ip(request) -> str:
    real = request.headers.get("x-real-ip")
    if real:
        return real.strip()
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[-1].strip()
    return request.client.host if request.client else "unknown"


def limit_for(path: str) -> tuple[str, int] | None:
    for prefix, per_minute in RULES:
        if path.startswith(prefix):
            return prefix, per_minute
    return None


def allow(key: tuple[str, str], per_minute: int, now: float | None = None) -> bool:
    now = now if now is not None else time.monotonic()
    with _lock:
        hits = _hits.setdefault(key, deque())
        while hits and now - hits[0] > 60:
            hits.popleft()
        if len(hits) >= per_minute:
            return False
        hits.append(now)
        return True


def reset() -> None:
    with _lock:
        _hits.clear()


def install(app) -> None:
    @app.middleware("http")
    async def _rate_limit(request, call_next):
        rule = limit_for(request.url.path)
        if rule and not allow((rule[0], client_ip(request)), rule[1]):
            body = {"success": False, "error": {"code": "RATE_LIMITED",
                                                "message": "Too many requests. Please wait a minute and try again.",
                                                "trace_id": current_request_id()}}
            return JSONResponse(status_code=429, content=body, headers={"Retry-After": "60"})
        return await call_next(request)
