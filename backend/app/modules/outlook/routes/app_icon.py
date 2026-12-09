"""Signature Studio's own app icon, managed in Nexus Core (Applications -> Signature
Studio -> Change icon).

The Outlook add-in manifest and the browser icon point at /static/brand/icon-<size>.png.
These routes answer before the built-in static files: they fetch the icon Core publishes
for this app, resize it to the size asked for and cache it for a while, so replacing the
icon in Core changes the add-in and browser icon without a new manifest or release.
If Core has no icon or can't be reached, the icon built into the app is used.
"""
import io
import logging
import threading
import time

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, Response
from PIL import Image

from app import branding
from app.core.config import get_settings

logger = logging.getLogger(__name__)
router = APIRouter()

SIZES = (16, 32, 48, 64, 80, 128, 192, 256)
CACHE_SECONDS = 600
MAX_ICON_BYTES = 2 * 1024 * 1024
HEADERS = {"Cache-Control": "public, max-age=600"}

_lock = threading.Lock()
_source: dict[str, object] = {"at": 0.0, "image": None}
_resized: dict[int, bytes] = {}


def _fetch_core_icon() -> Image.Image | None:
    settings = get_settings()
    base = settings.core_base_url.rstrip("/")
    if not base:
        return None
    url = f"{base}/api/v1/applications/public/{settings.core_app_code}/icon"
    try:
        with httpx.Client(timeout=5.0, follow_redirects=True) as client:
            response = client.get(url)
        if response.status_code != 200 or not 0 < len(response.content) <= MAX_ICON_BYTES:
            return None
        image = Image.open(io.BytesIO(response.content))
        image.load()
        return image.convert("RGBA")
    except (httpx.HTTPError, OSError, ValueError) as exc:
        logger.warning("Could not use the app icon from Nexus Core: %s", exc)
        return None


def _square_png(image: Image.Image, size: int) -> bytes:
    """Fit the icon into a transparent size x size square, keeping its shape."""
    icon = image.copy()
    icon.thumbnail((size, size), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(icon, ((size - icon.width) // 2, (size - icon.height) // 2), icon)
    out = io.BytesIO()
    canvas.save(out, format="PNG", optimize=True)
    return out.getvalue()


def icon_png(size: int) -> bytes | None:
    """Core's icon at `size` px, or None to use the built-in icon."""
    now = time.monotonic()
    with _lock:
        if now - float(_source["at"]) >= CACHE_SECONDS:
            _source.update(at=now, image=_fetch_core_icon())
            _resized.clear()
        image = _source["image"]
        if image is None:
            return None
        if size not in _resized:
            _resized[size] = _square_png(image, size)  # type: ignore[arg-type]
        return _resized[size]


def _built_in(size: int):
    path = branding.STATIC_DIR / "brand" / f"icon-{size}.png"
    if path.is_file():
        return FileResponse(path, media_type="image/png", headers=HEADERS)
    with Image.open(branding.STATIC_DIR / "brand" / "icon-128.png") as image:
        return Response(content=_square_png(image.convert("RGBA"), size), media_type="image/png", headers=HEADERS)


@router.get("/static/brand/icon-{size}.png", include_in_schema=False)
def app_icon(size: int):
    """Public: the app icon at a standard size (Outlook add-in, browser icon)."""
    if size not in SIZES:
        raise HTTPException(status_code=404)
    body = icon_png(size)
    if body is None:
        return _built_in(size)
    return Response(content=body, media_type="image/png", headers=HEADERS)
