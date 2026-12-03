"""Sign-in through Nexus Core (single sign-on), same flow as Renew (03 Dec 2026).

1. The screen sends the browser to Core's /login?app=SIGNATURE with a redirect_uri,
   a PKCE code_challenge and a state value.
2. Core signs the person in (or they already are) and checks they may use Signature
   Studio, then sends the browser back to /sso/callback?code=...
3. The screen posts the code + code_verifier to POST /api/auth/sso/exchange. This module
   exchanges them at Core's POST /api/v1/auth/sso/token, then asks Core's GET
   /api/v1/auth/me who the person is (so no copy of Core's signing key is needed here).
4. Signature Studio maps the person to its own users row by email and issues its own
   session token, so every existing endpoint, role check and audit entry keeps working.

Core is the master for who may use Signature Studio and with which role
(`app_roles["SIGNATURE"]`: "admin" or "employee").
"""
from __future__ import annotations

import logging
from dataclasses import dataclass

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class CoreSsoError(Exception):
    """A sign-in that must be refused. `message` is safe to show; details go to the log only."""

    def __init__(self, message: str, status_code: int = 401, code: str = "SSO_FAILED"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


@dataclass(frozen=True)
class CoreIdentity:
    email: str
    full_name: str | None
    is_active: bool
    app_role: str | None


def _data(response: httpx.Response) -> dict:
    body = response.json()
    return body.get("data", body) if isinstance(body, dict) else {}


def exchange_code(code: str, code_verifier: str, redirect_uri: str,
                  transport: httpx.BaseTransport | None = None) -> CoreIdentity:
    s = get_settings()
    if not s.core_sso_active:
        raise CoreSsoError("Sign-in with Nexus Core is not enabled.", 404, "SSO_DISABLED")
    app_code = s.core_app_code
    try:
        with httpx.Client(base_url=s.core_url, timeout=s.core_sso_timeout_seconds, transport=transport) as client:
            token_response = client.post("/api/v1/auth/sso/token", json={
                "app": app_code, "code": code, "code_verifier": code_verifier, "redirect_uri": redirect_uri,
            })
            if token_response.status_code != 200:
                logger.warning("Core SSO token exchange refused: HTTP %s", token_response.status_code)
                raise CoreSsoError("The sign-in link has expired or was already used. Please sign in again.")
            access_token = _data(token_response).get("access_token")
            if not access_token:
                raise CoreSsoError("Nexus Core did not return a sign-in token. Please sign in again.", 502)
            me_response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access_token}"})
            if me_response.status_code != 200:
                logger.warning("Core /auth/me refused the SSO token: HTTP %s", me_response.status_code)
                raise CoreSsoError("Nexus Core could not confirm who you are. Please sign in again.")
            me = _data(me_response)
    except httpx.HTTPError as exc:
        logger.error("Nexus Core is unreachable for sign-in: %s", exc.__class__.__name__)
        raise CoreSsoError("Nexus Core is not reachable right now. Please try again in a minute.", 503,
                           "CORE_UNREACHABLE") from exc

    email = (me.get("email") or "").strip().lower()
    if not email:
        raise CoreSsoError("Nexus Core did not return an email address for this account.", 502)
    role = (me.get("app_roles") or {}).get(app_code)
    return CoreIdentity(email=email, full_name=me.get("full_name"), is_active=bool(me.get("is_active", True)),
                        app_role=role.lower() if isinstance(role, str) else None)
