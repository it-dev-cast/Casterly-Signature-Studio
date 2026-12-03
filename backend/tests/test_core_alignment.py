"""Nexus Core alignment (CAS-IT-SIG-2026-001): Sign in with Nexus Core, access/role from Core,
local login switch, Core service account for the sync, signed Core webhook."""
import hashlib
import hmac
import json
import time

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.modules.identity.routes import auth as auth_api
from app.core.config import get_settings
from app.database.models import Employee, User, UserRole
from app.modules.identity.services import core_sso
from app.modules.integrations.services import core_sync
from app.modules.identity.services.core_sso import CoreIdentity, CoreSsoError
from tests.conftest import ADMIN_PASSWORD, make_employee
from tests.test_core_sync import nexus_employee

VERIFIER = "v" * 43


@pytest.fixture
def sso_on(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "core_sso_enabled", True)
    monkeypatch.setattr(s, "core_base_url", "https://core.test/auth")
    return s


def _exchange(client):
    return client.post("/api/auth/sso/exchange",
                       json={"code": "code-12345", "code_verifier": VERIFIER, "redirect_uri": "https://sig.test/sso/callback"})


def _identity(monkeypatch, email="ravi@casterly.com", role="employee", active=True):
    monkeypatch.setattr(auth_api, "exchange_code",
                        lambda *a, **k: CoreIdentity(email=email, full_name="Ravi", is_active=active, app_role=role))


def test_options(client, sso_on):
    data = client.get("/api/auth/options").json()["data"]
    assert data == {"core_sso_enabled": True, "core_login_url": "https://core.test/auth/login",
                    "core_app_code": "SIGNATURE", "local_login_enabled": True}


def test_options_when_off(client):
    data = client.get("/api/auth/options").json()["data"]
    assert data["core_sso_enabled"] is False and data["core_login_url"] is None


def test_sso_creates_account_and_links_employee(client, db, sso_on, monkeypatch):
    emp = make_employee(db, code="E1", first="Ravi", last="K", designation="Engineer", email="ravi@casterly.com",
                        with_login=False)
    _identity(monkeypatch, email="ravi@casterly.com", role="employee")
    r = _exchange(client)
    assert r.status_code == 200, r.text
    body = r.json()["data"]
    assert body["user"]["role"] == "EMPLOYEE" and body["employee"]["id"] == emp.id and body["access_token"]
    db.expire_all()
    user = db.scalar(select(User).where(User.email == "ravi@casterly.com"))
    assert db.get(Employee, emp.id).user_id == user.id
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200


def test_sso_role_comes_from_core(client, db, admin, sso_on, monkeypatch):
    _identity(monkeypatch, email=admin.email, role="employee")
    assert _exchange(client).json()["data"]["user"]["role"] == "EMPLOYEE"
    db.expire_all()
    assert db.get(User, admin.id).role == UserRole.EMPLOYEE
    _identity(monkeypatch, email=admin.email.upper(), role="Admin")
    r = _exchange(client)
    assert r.status_code == 200, r.text
    assert r.json()["data"]["user"]["role"] == "ADMIN"


@pytest.mark.parametrize("role,active,code", [(None, True, "NO_APP_ROLE"), ("viewer", True, "NO_APP_ROLE"),
                                              ("admin", False, "ACCOUNT_DISABLED")])
def test_sso_refused(client, sso_on, monkeypatch, role, active, code):
    _identity(monkeypatch, role=role, active=active)
    r = _exchange(client)
    assert r.status_code == 403 and r.json()["error"]["code"] == code


def test_sso_refused_for_deactivated_account(client, db, admin, sso_on, monkeypatch):
    admin.is_active = False
    db.commit()
    _identity(monkeypatch, email=admin.email, role="admin")
    assert _exchange(client).status_code == 403


def test_sso_disabled_returns_404(client):
    r = _exchange(client)
    assert r.status_code == 404 and r.json()["error"]["code"] == "SSO_DISABLED"


def test_local_login_switch(client, admin, monkeypatch):
    payload = {"email": admin.email, "password": ADMIN_PASSWORD}
    assert client.post("/api/auth/login", json=payload).status_code == 200
    monkeypatch.setattr(get_settings(), "local_login_enabled", False)
    r = client.post("/api/auth/login", json=payload)
    assert r.status_code == 403 and r.json()["error"]["code"] == "LOCAL_LOGIN_DISABLED"


def test_exchange_code_against_core(sso_on):
    seen = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request.url.path)
        if request.url.path == "/auth/api/v1/auth/sso/token":
            body = json.loads(request.content)
            assert body["app"] == "SIGNATURE" and body["code_verifier"] == VERIFIER
            return httpx.Response(200, json={"data": {"access_token": "core-tok"}})
        if request.url.path == "/auth/api/v1/auth/me":
            assert request.headers["authorization"] == "Bearer core-tok"
            return httpx.Response(200, json={"data": {"email": " Ravi@Casterly.com ", "full_name": "Ravi",
                                                      "is_active": True, "app_roles": {"SIGNATURE": "admin", "RENEW": "qc"}}})
        return httpx.Response(404)

    ident = core_sso.exchange_code("code-12345", VERIFIER, "https://sig.test/sso/callback",
                                   transport=httpx.MockTransport(handler))
    assert (ident.email, ident.app_role) == ("ravi@casterly.com", "admin")

    with pytest.raises(CoreSsoError) as err:
        core_sso.exchange_code("bad", VERIFIER, "https://sig.test/sso/callback",
                               transport=httpx.MockTransport(lambda r: httpx.Response(400)))
    assert err.value.status_code == 401


def test_service_account_sync():
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        if request.url.path == "/api/v1/auth/token":
            body = json.loads(request.content)
            assert body == {"grant_type": "client_credentials", "client_id": "cid", "client_secret": "sec"}
            return httpx.Response(200, json={"data": {"access_token": "svc", "expires_in": 600}})
        assert request.headers["authorization"] == "Bearer svc"
        if request.url.path == "/api/v1/employees/7":
            return httpx.Response(200, json={"data": nexus_employee(7, "asha@casterly.com")})
        return httpx.Response(404)

    c = core_sync.NexusAuthClient("http://core.test", client_id="cid", client_secret="sec",
                                   transport=httpx.MockTransport(handler))
    assert c.employee(7)["email"] == "asha@casterly.com"
    assert "/api/v1/auth/login" not in calls
    with pytest.raises(core_sync.NexusAuthNotFound):
        c.employee(8)


def _signed(secret, body: bytes, ts=None):
    ts = str(int(ts or time.time()))
    sig = "sha256=" + hmac.new(secret.encode(), f"{ts}.".encode() + body, hashlib.sha256).hexdigest()
    return {"X-Nexus-Timestamp": ts, "X-Nexus-Signature": sig, "Content-Type": "application/json"}


def test_core_webhook(client, db, engine, monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "core_webhook_secret", "w" * 32)
    monkeypatch.setattr(s, "core_base_url", "http://core.test")
    monkeypatch.setattr(s, "core_client_id", "cid")
    monkeypatch.setattr(s, "core_client_secret", "sec")
    state = {"exists": True}

    def handler(request):
        if request.url.path == "/api/v1/auth/token":
            return httpx.Response(200, json={"data": {"access_token": "svc", "expires_in": 600}})
        if request.url.path == "/api/v1/employees/5":
            return httpx.Response(200, json={"data": nexus_employee(5, "neha@casterly.com", first_name="Neha")}) \
                if state["exists"] else httpx.Response(404)
        if request.url.path == "/api/v1/companies":
            return httpx.Response(200, json={"data": {"items": [{"id": 1, "name": "Casterly"}], "has_more": False}})
        return httpx.Response(404)

    fake = core_sync.NexusAuthClient("http://core.test", client_id="cid", client_secret="sec",
                                      transport=httpx.MockTransport(handler))
    monkeypatch.setattr(core_sync, "_client_for_settings", lambda: fake)
    from app.modules.integrations.routes import integrations
    monkeypatch.setattr(integrations, "SessionLocal", sessionmaker(bind=engine, expire_on_commit=False))

    body = json.dumps({"event_id": 1, "event_type": "employee.create", "resource_type": "employee",
                       "resource_id": "5"}).encode()
    url = "/api/integrations/core/webhook"
    assert client.post(url, content=body, headers={"Content-Type": "application/json"}).status_code == 401
    assert client.post(url, content=body, headers=_signed("x" * 32, body)).status_code == 401
    assert client.post(url, content=body, headers=_signed("w" * 32, body, time.time() - 900)).status_code == 401
    r = client.post(url, content=body, headers=_signed("w" * 32, body))
    assert r.status_code == 200 and r.json()["data"]["created"] == 1
    db.expire_all()
    neha = db.scalar(select(Employee).where(Employee.email == "neha@casterly.com"))
    assert neha.nexus_employee_id == 5 and neha.is_active

    state["exists"] = False
    r = client.post(url, content=body, headers=_signed("w" * 32, body))
    assert r.json()["data"]["deactivated"] == 1
    db.expire_all()
    assert db.get(Employee, neha.id).is_active is False

    other = json.dumps({"resource_type": "supplier", "resource_id": "3"}).encode()
    assert client.post(url, content=other, headers=_signed("w" * 32, other)).json()["data"]["status"] == "ignored"


def test_webhook_disabled_without_secret(client):
    assert client.post("/api/integrations/core/webhook", content=b"{}").status_code == 404


def test_theme_from_core(client, monkeypatch):
    from app.modules.platform.services import core_theme
    core_theme.clear_cache()
    assert client.get("/api/theme").json()["data"] == {"source": "built-in", "theme": None}  # Core not set up

    monkeypatch.setattr(get_settings(), "core_base_url", "http://core.test")
    tokens = {"color.primary-600": {"group": "color", "light": "#5e8a0e", "dark": "#8fbf1f"}}
    hits = []

    def handler(request):
        hits.append(request.url.path)
        return httpx.Response(200, json={"data": {"id": 1, "name": "Casterly", "version": 3, "tokens": tokens}})

    t = core_theme.current_theme(transport=httpx.MockTransport(handler), now=1000.0)
    assert t["tokens"] == tokens and hits == ["/api/v1/theme/default"]
    assert core_theme.current_theme(transport=httpx.MockTransport(handler), now=1100.0) is t  # cached
    # Core down after the cache expires: last good theme is kept.
    down = httpx.MockTransport(lambda r: (_ for _ in ()).throw(httpx.ConnectError("down")))
    assert core_theme.current_theme(transport=down, now=2000.0)["version"] == 3
    assert client.get("/api/theme").json()["data"]["source"] == "core"
    core_theme.clear_cache()


def test_no_local_employees_when_core_sync_is_on(client, admin_headers, monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "core_base_url", "https://core.test")
    monkeypatch.setattr(s, "core_client_id", "cid")
    monkeypatch.setattr(s, "core_client_secret", "sec")
    body = {"employee_code": "E9", "first_name": "A", "last_name": "B", "designation": "X", "email": "ab@casterly.com"}
    r = client.post("/api/employees", json=body, headers=admin_headers)
    assert r.status_code == 409 and r.json()["error"]["code"] == "EMPLOYEES_FROM_CORE"
    status = client.get("/api/integrations/core", headers=admin_headers).json()["data"]
    assert status["enabled"] is True and status["auth"] == "service_account" and status["interval_seconds"] == 900
