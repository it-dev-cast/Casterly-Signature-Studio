"""Company-wide Outlook add-in rollout (Dec 2026): light banner, coverage screen, rollout settings,
short setup email once the add-in is installed for everyone."""
import io
from datetime import timedelta
from pathlib import Path

from PIL import Image

from app.database.models import OutlookAddinStatus
from app.database.types import utcnow
from app.modules.banners.routes import live_banner
from tests.conftest import _UPLOADS, banner_payload, create_banner, make_employee, publish

SETTINGS = {"company_name": "Casterly Private Limited", "company_website": None, "legal_disclaimer": None}


def _transparent_banner(key: str) -> str:
    target = Path(_UPLOADS) / key
    target.parent.mkdir(parents=True, exist_ok=True)
    Image.new("RGBA", (960, 240), (30, 58, 138, 120)).save(target, format="PNG")
    return f"/uploads/{key}"


# ------------------------------------------------------------------ light banner --
def test_light_banner_is_a_jpeg_cached_only_for_versioned_addresses(client, admin_headers, template, john):
    banner = create_banner(client, admin_headers, "Launch")
    publish(client, admin_headers, banner["id"])
    versioned = client.get("/banner/current.jpg", params={"v": "1-2"})
    assert versioned.status_code == 200 and versioned.headers["content-type"] == "image/jpeg"
    assert versioned.headers["cache-control"] == "public, max-age=86400"
    assert Image.open(io.BytesIO(versioned.content)).format == "JPEG"
    plain = client.get("/banner/current.jpg")
    assert plain.headers["cache-control"].startswith("no-cache")
    # The classic address stays the original file and is never kept without a version.
    assert client.get("/banner/current.png").headers["cache-control"].startswith("no-cache")


def test_light_banner_is_resized_to_the_signature_2x_width(tmp_path):
    path = tmp_path / "big.png"
    Image.effect_noise((1200, 300), 60).convert("RGB").save(path, format="PNG")  # photo-like banner
    data, media_type = live_banner._for_email(str(path), path.stat().st_mtime_ns)
    img = Image.open(io.BytesIO(data))
    assert media_type == "image/jpeg" and img.size == (960, 240)
    assert len(data) < path.stat().st_size


def test_transparent_banner_stays_png_in_the_addin_signature(client, admin_headers, template, john):
    banner = create_banner(client, admin_headers, "Clear", image_url=_transparent_banner("banners/clear.png"))
    publish(client, admin_headers, banner["id"])
    html = client.get("/api/outlook/signature", params={"email": "john@company.com"}).text
    assert "/banner/current.png?v=" in html and "/banner/current.jpg" not in html
    served = client.get("/banner/current.jpg", params={"v": "x"})
    assert served.headers["content-type"] == "image/png"  # transparency kept


def test_no_banner_uses_the_blank_strip(client, template, john):
    html = client.get("/api/outlook/signature", params={"email": "john@company.com"}).text
    assert "/banner/current.png?v=none" in html
    assert client.get("/banner/current.jpg").headers["content-type"] == "image/png"


# ------------------------------------------------------------------ settings --
def test_rollout_settings_default_off_and_are_kept_when_not_sent(client, admin_headers):
    data = client.get("/api/settings", headers=admin_headers).json()["data"]
    assert data["addin_disable_outlook_signature"] is False and data["addin_deployed_for_everyone"] is False
    r = client.put("/api/settings", headers=admin_headers,
                   json={**SETTINGS, "addin_disable_outlook_signature": True, "addin_deployed_for_everyone": True})
    assert r.status_code == 200 and r.json()["data"]["addin_disable_outlook_signature"] is True
    # An older client that doesn't send the new fields doesn't reset them.
    r = client.put("/api/settings", headers=admin_headers, json=SETTINGS)
    assert r.json()["data"]["addin_disable_outlook_signature"] is True
    assert r.json()["data"]["addin_deployed_for_everyone"] is True
    sig = client.get("/api/outlook/signature", params={"email": "nobody@x.com"})
    assert sig.status_code == 404


def test_signature_tells_the_addin_whether_to_switch_off_own_signatures(client, admin_headers, template, john):
    r = client.get("/api/outlook/signature", params={"email": "john@company.com"})
    assert r.headers["x-casterly-disable-client-signature"] == "false"
    client.put("/api/settings", headers=admin_headers, json={**SETTINGS, "addin_disable_outlook_signature": True})
    r = client.get("/api/outlook/signature", params={"email": "john@company.com"})
    assert r.headers["x-casterly-disable-client-signature"] == "true"


# ------------------------------------------------------------------ coverage --
def test_coverage_lists_every_active_employee_with_what_the_addin_reported(client, db, admin_headers, template, john):
    now = utcnow()
    working = make_employee(db, code="E2", first="Asha", last="K", designation="HR", email="asha@company.com",
                            with_login=False)
    old = make_employee(db, code="E3", first="Ravi", last="M", designation="Sales", email="ravi@company.com",
                        with_login=False)
    failing = make_employee(db, code="E4", first="Zed", last="Q", designation="Ops", email="zed@company.com",
                            with_login=False)
    gone = make_employee(db, code="E5", first="Old", last="Leaver", designation="X", email="old@company.com",
                         with_login=False, is_active=False)
    db.add_all([
        OutlookAddinStatus(employee_id=working.id, last_seen_at=now, last_inserted_at=now, last_source="auto",
                           last_status="inserted", host="OfficeOnline 1.0"),
        OutlookAddinStatus(employee_id=old.id, last_seen_at=now - timedelta(days=9),
                           last_inserted_at=now - timedelta(days=9), last_source="auto", last_status="inserted",
                           host="PC 16.0"),
        OutlookAddinStatus(employee_id=failing.id, last_seen_at=now, last_source="auto", last_status="error",
                           last_detail="HTTP 404", host="iOS 4.2"),
    ])
    db.commit()
    data = client.get("/api/outlook/coverage", headers=admin_headers).json()["data"]
    by_name = {i["full_name"]: i for i in data["items"]}
    assert "Old Leaver" not in by_name and data["total"] == 4
    assert by_name["Asha K"]["status"] == "working" and by_name["Asha K"]["outlook"] == "Outlook on the web / new Outlook"
    assert by_name["Ravi M"]["status"] == "not_recent" and by_name["Ravi M"]["outlook"] == "Classic Outlook (Windows)"
    assert by_name["Zed Q"]["status"] == "error" and by_name["Zed Q"]["last_detail"] == "HTTP 404"
    assert by_name["John Smith"]["status"] == "not_set_up"
    assert data["counts"] == {"working": 1, "not_recent": 1, "kept_own": 0, "error": 1, "not_set_up": 1}
    assert gone.id not in [i["employee_id"] for i in data["items"]]


def test_coverage_is_admin_only(client, john_headers):
    assert client.get("/api/outlook/coverage", headers=john_headers).status_code == 403
    assert client.get("/api/outlook/coverage").status_code == 401


# ------------------------------------------------------------------ setup email / page --
def test_setup_email_and_page_become_a_short_notice_once_installed_for_everyone(client, admin_headers, template, john):
    from app.modules.outlook.routes import setup

    before = client.get(f"/api/signatures/{john.id}/setup-link", headers=admin_headers).json()["data"]
    assert before["subject"].endswith("is ready") and "Set up my signature" in before["email_html"]
    page = client.get(f"/setup/{setup.setup_key(john.id)}").text
    assert "Choose the Outlook you use below" in page and "<details>" not in page

    client.put("/api/settings", headers=admin_headers, json={**SETTINGS, "addin_deployed_for_everyone": True})
    after = client.get(f"/api/signatures/{john.id}/setup-link", headers=admin_headers).json()["data"]
    assert after["subject"] == "Your Casterly Private Limited email signature is now automatic"
    assert "You don't need to do anything" in after["email_html"] and "View my signature" in after["email_html"]
    assert "Set up my signature" not in after["email_html"]
    page = client.get(f"/setup/{setup.setup_key(john.id)}").text
    assert "added <b>automatically</b>" in page
    assert "<details>" in page and "Download Outlook Installer" in page  # manual steps kept as a fallback
