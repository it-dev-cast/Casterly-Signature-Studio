"""Phase B (CAS-IT-SIG-2026-001): request IDs, readiness/build stamp, rate limits, audit before/after, /api/v1."""
import json
import logging

from app.core import rate_limit
from app.core.observability import JsonFormatter, request_id_var
from tests.conftest import ADMIN_PASSWORD


def test_request_id_is_generated_or_kept(client):
    r = client.get("/api/health")
    assert len(r.headers["X-Request-ID"]) == 32
    r = client.get("/api/health", headers={"X-Request-ID": "abc-12345-xyz"})
    assert r.headers["X-Request-ID"] == "abc-12345-xyz"
    r = client.get("/api/health", headers={"X-Request-ID": "bad id with spaces <script>"})
    assert r.headers["X-Request-ID"] != "bad id with spaces <script>"


def test_error_carries_trace_id(client):
    r = client.get("/api/auth/me")
    assert r.status_code == 401 and r.json()["error"]["trace_id"] == r.headers["X-Request-ID"]


def test_health_and_readiness(client):
    h = client.get("/api/health").json()["data"]
    assert h["status"] == "ok" and h["version"] and h["build_time"]
    assert client.get("/api/readiness").json()["data"] == {"status": "ready", "database": "ok"}


def test_v1_paths_work_too(client, admin):
    r = client.post("/api/v1/auth/login", json={"email": admin.email, "password": ADMIN_PASSWORD})
    assert r.status_code == 200
    tok = r.json()["data"]["access_token"]
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok}"}).status_code == 200
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok}"}).status_code == 200


def test_login_rate_limit(client, admin):
    for _ in range(30):
        assert client.post("/api/auth/login", json={"email": admin.email, "password": "wrong"}).status_code == 401
    r = client.post("/api/auth/login", json={"email": admin.email, "password": ADMIN_PASSWORD})
    assert r.status_code == 429 and r.json()["error"]["code"] == "RATE_LIMITED" and r.headers["Retry-After"] == "60"
    # Another address is not affected.
    assert client.post("/api/auth/login", json={"email": admin.email, "password": ADMIN_PASSWORD},
                       headers={"X-Real-IP": "10.9.9.9"}).status_code == 200


def test_rate_limit_window_moves():
    rate_limit.reset()
    key = ("/x", "1.1.1.1")
    assert all(rate_limit.allow(key, 2, now=t) for t in (0, 1))
    assert not rate_limit.allow(key, 2, now=2)
    assert rate_limit.allow(key, 2, now=62)


def test_audit_keeps_before_and_after(client, admin_headers, john):
    body = client.get(f"/api/employees/{john.id}", headers=admin_headers).json()["data"]
    payload = {k: body.get(k) for k in ("employee_code", "first_name", "last_name", "display_name", "designation",
                                         "department", "company", "email", "phone", "mobile", "website",
                                         "profile_photo_url", "linkedin_url", "twitter_url", "instagram_url",
                                         "other_social_url", "is_active")}
    payload["designation"] = "Principal Engineer"
    r = client.put(f"/api/employees/{john.id}", json=payload, headers=admin_headers)
    assert r.status_code == 200, r.text
    logs = client.get("/api/audit-logs", headers=admin_headers).json()["data"]["items"]
    upd = next(x for x in logs if x["action"] == "EMPLOYEE_UPDATED")
    assert upd["changes"]["designation"][1] == "Principal Engineer"
    assert "password_hash" not in (upd["changes"] or {})


def test_json_log_line_has_request_id():
    rec = logging.LogRecord("t", logging.INFO, __file__, 1, "hello", None, None)
    token = request_id_var.set("rid-123456")
    try:
        line = json.loads(JsonFormatter().format(rec))
    finally:
        request_id_var.reset(token)
    assert line["message"] == "hello" and line["request_id"] == "rid-123456" and line["level"] == "INFO"
