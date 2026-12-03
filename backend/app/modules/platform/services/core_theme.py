"""Theme from Nexus Core (03 Dec 2026): every Nexus app takes its colours from Core.

GET /api/theme returns Core's theme for this app: the service account's company theme
(GET /api/v1/theme/current) when a service account is set up, otherwise Core's public default
(GET /api/v1/theme/default). Cached for THEME_CACHE_SECONDS; if Core cannot be reached the last
good theme is served, and with none the screen keeps its built-in colours.
"""
from __future__ import annotations

import logging
import threading
import time

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)
THEME_CACHE_SECONDS = 300
_lock = threading.Lock()
_cache: dict = {"theme": None, "at": 0.0}


def _fetch(transport: httpx.BaseTransport | None = None) -> dict | None:
    s = get_settings()
    if not s.core_url:
        return None
    with httpx.Client(base_url=s.core_url, timeout=5, transport=transport) as client:
        if s.core_service_account:
            from app.modules.integrations.services import core_sync

            try:
                r = core_sync._client_for_settings()._get("/api/v1/theme/current", {})
                return r if isinstance(r, dict) and r.get("tokens") else None
            except core_sync.NexusAuthError as err:
                logger.info("Core company theme not available (%s); using Core's default theme.", err)
        r = client.get("/api/v1/theme/default")
        if r.status_code != 200:
            return None
        body = r.json()
        data = body.get("data", body)
        return data if isinstance(data, dict) and data.get("tokens") else None


def current_theme(transport: httpx.BaseTransport | None = None, now: float | None = None) -> dict | None:
    now = now or time.time()
    with _lock:
        if _cache["theme"] is not None and now - _cache["at"] < THEME_CACHE_SECONDS:
            return _cache["theme"]
    try:
        theme = _fetch(transport)
    except (httpx.HTTPError, ValueError) as err:
        logger.warning("Nexus Core theme could not be loaded: %s", err.__class__.__name__)
        theme = None
    with _lock:
        if theme is not None:
            _cache.update(theme=theme, at=now)
        return _cache["theme"]


def clear_cache() -> None:
    with _lock:
        _cache.update(theme=None, at=0.0)
