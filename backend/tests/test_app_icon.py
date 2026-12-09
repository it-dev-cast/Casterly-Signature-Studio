"""Signature Studio's app icon (Outlook add-in and browser) comes from Nexus Core."""
import io

import httpx
from PIL import Image

from app.core.config import get_settings
from app.modules.outlook.routes import app_icon


def _reset():
    app_icon._source.update(at=0.0, image=None)
    app_icon._resized.clear()


def test_built_in_icon_when_core_has_none(client, monkeypatch):
    _reset()
    monkeypatch.setattr(get_settings(), "core_base_url", "")
    r = client.get("/static/brand/icon-80.png")
    assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    assert Image.open(io.BytesIO(r.content)).size == (80, 80)
    assert client.get("/static/brand/icon-81.png").status_code == 404
    assert Image.open(io.BytesIO(client.get("/static/brand/icon-192.png").content)).size == (192, 192)


def test_core_icon_resized_for_each_size(client, monkeypatch):
    _reset()
    source = io.BytesIO()
    Image.new("RGBA", (512, 256), (72, 48, 144, 255)).save(source, format="PNG")
    seen = []

    class FakeClient:
        def __init__(self, *a, **k):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def get(self, url):
            seen.append(url)
            return httpx.Response(200, content=source.getvalue(), headers={"content-type": "image/png"})

    monkeypatch.setattr(get_settings(), "core_base_url", "https://core.example.com")
    monkeypatch.setattr(app_icon.httpx, "Client", FakeClient)
    for size in (16, 64, 128):
        r = client.get(f"/static/brand/icon-{size}.png")
        img = Image.open(io.BytesIO(r.content))
        assert r.status_code == 200 and img.size == (size, size)
        assert img.getpixel((size // 2, size // 2))[:3] == (72, 48, 144)  # Core's icon, not the built-in one
        assert img.getpixel((size // 2, 0))[3] == 0  # wide icon kept its shape on a transparent square
    assert seen == ["https://core.example.com/api/v1/applications/public/SIGNATURE/icon"]  # fetched once, then cached
    _reset()
