from datetime import datetime, timedelta, timezone

from tests.conftest import banner_payload, create_banner, current_banner, publish, stored_image


def _iso(dt: datetime) -> str:
    return dt.isoformat()


def test_create_banner_is_draft(client, admin_headers):
    b = create_banner(client, admin_headers, "Company Anniversary", title="Celebrating 10 Years")
    assert b["status"] == "DRAFT" and b["effective_status"] == "DRAFT"
    assert b["image_public_url"] == "https://sig.test/uploads/banners/company-anniversary.png"
    assert "<img" in b["html"] and "Celebrating 10 Years" in b["html"]
    assert b["created_by_email"] == "admin@test.com"


def test_invalid_banner_rejected(client, admin_headers):
    """TEST 9"""
    invalid = [
        {"name": ""},
        {"title": "   "},
        {"image_url": ""},
        {"image_url": "not a url"},
        {"image_url": "C:\\images\\banner.png"},
        {"image_url": "/uploads/../../etc/passwd"},
        {"target_url": "ftp://example.com"},
        {"target_url": "javascript:alert(1)"},
        {"start_date": "not-a-date"},
    ]
    for override in invalid:
        r = client.post("/api/banners", json=banner_payload(**override), headers=admin_headers)
        assert r.status_code == 422, override
        assert r.json()["success"] is False
    assert client.get("/api/banners", headers=admin_headers).json()["data"] == []


def test_end_date_before_start_date_rejected(client, admin_headers):
    """TEST 10"""
    start = datetime(2026, 12, 31, tzinfo=timezone.utc)
    r = client.post(
        "/api/banners",
        json=banner_payload(start_date=_iso(start), end_date=_iso(start - timedelta(days=1))),
        headers=admin_headers,
    )
    assert r.status_code == 422
    assert "End date must be after the start date" in r.json()["error"]["message"]


def test_dates_are_normalised_to_utc(client, admin_headers):
    b = create_banner(client, admin_headers, start_date="2027-01-01T09:00:00+05:30")
    assert b["start_date"].startswith("2027-01-01T03:30:00")


def test_only_one_banner_published(client, admin_headers):
    a = create_banner(client, admin_headers, "A")
    b = create_banner(client, admin_headers, "B")
    publish(client, admin_headers, a["id"])
    publish(client, admin_headers, b["id"])
    statuses = {x["name"]: x["status"] for x in client.get("/api/banners", headers=admin_headers).json()["data"]}
    assert statuses == {"A": "DRAFT", "B": "PUBLISHED"}


def test_publish_already_published_conflict(client, admin_headers):
    a = create_banner(client, admin_headers)
    publish(client, admin_headers, a["id"])
    r = publish(client, admin_headers, a["id"])
    assert r.status_code == 409 and r.json()["error"]["code"] == "ALREADY_PUBLISHED"


def test_publish_expired_banner_rejected(client, admin_headers):
    past_end = datetime.now(timezone.utc) - timedelta(days=1)
    a = create_banner(client, admin_headers, end_date=_iso(past_end))
    r = publish(client, admin_headers, a["id"])
    assert r.status_code == 400 and r.json()["error"]["code"] == "BANNER_EXPIRED"
    assert current_banner(client, admin_headers) is None


def test_scheduled_banner_is_not_current_until_start(client, admin_headers):
    future = datetime.now(timezone.utc) + timedelta(days=3)
    a = create_banner(client, admin_headers, start_date=_iso(future))
    r = publish(client, admin_headers, a["id"])
    assert r.status_code == 200
    assert r.json()["data"]["status"] == "PUBLISHED"
    assert r.json()["data"]["effective_status"] == "SCHEDULED"
    assert current_banner(client, admin_headers) is None


def test_unpublish_only_published(client, admin_headers):
    a = create_banner(client, admin_headers)
    r = client.post(f"/api/banners/{a['id']}/unpublish", headers=admin_headers)
    assert r.status_code == 409 and r.json()["error"]["code"] == "NOT_PUBLISHED"


def test_archive_published_removes_from_current(client, admin_headers):
    a = create_banner(client, admin_headers)
    publish(client, admin_headers, a["id"])
    r = client.post(f"/api/banners/{a['id']}/archive", headers=admin_headers)
    assert r.status_code == 200 and r.json()["data"]["status"] == "ARCHIVED"
    assert current_banner(client, admin_headers) is None


def test_archived_banner_cannot_be_published_or_edited(client, admin_headers):
    a = create_banner(client, admin_headers)
    client.post(f"/api/banners/{a['id']}/archive", headers=admin_headers)
    assert publish(client, admin_headers, a["id"]).json()["error"]["code"] == "BANNER_ARCHIVED"
    r = client.put(f"/api/banners/{a['id']}", json=banner_payload("Edited"), headers=admin_headers)
    assert r.status_code == 409
    r = client.post(f"/api/banners/{a['id']}/archive", headers=admin_headers)
    assert r.json()["error"]["code"] == "ALREADY_ARCHIVED"


def test_edit_published_banner_updates_signatures_live(client, admin_headers, template, john):
    a = create_banner(client, admin_headers)
    publish(client, admin_headers, a["id"])
    new_image = stored_image("banners/new.png", (960, 240))
    r = client.put(f"/api/banners/{a['id']}", json=banner_payload("A", image_url=new_image), headers=admin_headers)
    assert r.status_code == 200 and r.json()["data"]["status"] == "PUBLISHED"
    html = client.get(f"/api/signatures/{john.id}", headers=admin_headers).json()["data"]["html"]
    assert f"https://sig.test{new_image}" in html


def test_delete_rules(client, admin_headers):
    a = create_banner(client, admin_headers)
    publish(client, admin_headers, a["id"])
    r = client.delete(f"/api/banners/{a['id']}", headers=admin_headers)
    assert r.status_code == 409 and r.json()["error"]["code"] == "BANNER_PUBLISHED"
    client.post(f"/api/banners/{a['id']}/unpublish", headers=admin_headers)
    assert client.delete(f"/api/banners/{a['id']}", headers=admin_headers).status_code == 200
    assert client.get(f"/api/banners/{a['id']}", headers=admin_headers).status_code == 404


def test_status_filter(client, admin_headers):
    a = create_banner(client, admin_headers, "A")
    create_banner(client, admin_headers, "B")
    publish(client, admin_headers, a["id"])
    names = lambda s: [x["name"] for x in client.get(f"/api/banners?status={s}", headers=admin_headers).json()["data"]]
    assert names("PUBLISHED") == ["A"]
    assert names("DRAFT") == ["B"]
    assert names("ARCHIVED") == []


def test_preview_unsaved_banner_uses_shared_renderer(client, admin_headers):
    from app.modules.signatures.renderers.banner import render_banner_html
    from app.modules.signatures.renderers.context import BannerView

    payload = banner_payload("Preview Me")
    r = client.post("/api/banners/preview", json=payload, headers=admin_headers)
    assert r.status_code == 200
    expected = render_banner_html(BannerView(
        title=payload["title"],
        image_src="https://sig.test" + payload["image_url"],
        target_url=payload["target_url"],
        height=120,  # a 960 x 240 banner has a fixed height
    ))
    assert r.json()["data"]["html"] == expected


def test_current_banner_none_when_nothing_published(client, admin_headers):
    create_banner(client, admin_headers)
    assert current_banner(client, admin_headers) is None


# --- Scheduled campaign banners (08 Dec 2026) ---------------------------------------------
def test_campaign_published_ahead_keeps_the_everyday_banner(client, admin_headers):
    everyday = create_banner(client, admin_headers, "Everyday")
    publish(client, admin_headers, everyday["id"])
    start = datetime.now(timezone.utc) + timedelta(days=30)
    festival = create_banner(client, admin_headers, "Sankranthi", start_date=_iso(start), end_date=_iso(start + timedelta(days=2)))
    r = publish(client, admin_headers, festival["id"])
    assert r.status_code == 200 and r.json()["data"]["effective_status"] == "SCHEDULED"
    statuses = {x["name"]: x["status"] for x in client.get("/api/banners", headers=admin_headers).json()["data"]}
    assert statuses == {"Everyday": "PUBLISHED", "Sankranthi": "PUBLISHED"}
    assert current_banner(client, admin_headers)["name"] == "Everyday"


def test_running_campaign_wins_and_everyday_returns(client, db, admin_headers):
    from app.database.models import Banner
    from app.modules.banners.services.banner_service import get_current_published_banner

    everyday = create_banner(client, admin_headers, "Everyday")
    publish(client, admin_headers, everyday["id"])
    now = datetime.now(timezone.utc)
    festival = create_banner(client, admin_headers, "Festival", start_date=_iso(now - timedelta(hours=1)), end_date=_iso(now + timedelta(days=1)))
    publish(client, admin_headers, festival["id"])
    assert current_banner(client, admin_headers)["name"] == "Festival"
    assert get_current_published_banner(db, now + timedelta(days=2)).name == "Everyday"
    assert get_current_published_banner(db, now - timedelta(days=1)).name == "Everyday"
    assert db.get(Banner, everyday["id"]).status.value == "PUBLISHED"


def test_overlapping_campaigns_rejected(client, admin_headers):
    start = datetime.now(timezone.utc) + timedelta(days=10)
    a = create_banner(client, admin_headers, "A", start_date=_iso(start), end_date=_iso(start + timedelta(days=3)))
    publish(client, admin_headers, a["id"])
    b = create_banner(client, admin_headers, "B", start_date=_iso(start + timedelta(days=2)), end_date=_iso(start + timedelta(days=5)))
    r = publish(client, admin_headers, b["id"])
    assert r.status_code == 409 and r.json()["error"]["code"] == "BANNER_DATES_OVERLAP"
    c = create_banner(client, admin_headers, "C", start_date=_iso(start + timedelta(days=3)), end_date=_iso(start + timedelta(days=4)))
    assert publish(client, admin_headers, c["id"]).status_code == 200  # back-to-back is fine


def test_editing_published_banner_keeps_the_rules(client, admin_headers):
    everyday = create_banner(client, admin_headers, "Everyday")
    publish(client, admin_headers, everyday["id"])
    start = datetime.now(timezone.utc) + timedelta(days=10)
    festival = create_banner(client, admin_headers, "Festival", start_date=_iso(start), end_date=_iso(start + timedelta(days=1)))
    publish(client, admin_headers, festival["id"])
    # Clearing the festival's dates would make two everyday banners.
    r = client.put(f"/api/banners/{festival['id']}", json=banner_payload(name="Festival", start_date=None, end_date=None), headers=admin_headers)
    assert r.status_code == 409 and r.json()["error"]["code"] == "STANDING_BANNER_EXISTS"
    assert client.get(f"/api/banners/{festival['id']}", headers=admin_headers).json()["data"]["start_date"] is not None
