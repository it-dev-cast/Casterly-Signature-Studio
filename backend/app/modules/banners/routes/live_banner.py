"""Public, fixed addresses for "whatever banner is published right now".

Signatures installed into Outlook embed these URLs instead of a specific banner, so
publishing, replacing or unpublishing a banner changes them with no reinstall:

    GET /banner/current.png   the current banner image (or an invisible strip if none)
    GET /banner/current.jpg   the same banner, made light for email (used by the Outlook add-in):
                              resized to the signature's 2x size and sent as a JPEG; a banner with
                              transparency is sent as a PNG instead
    GET /banner/current       redirects to the current banner's target URL

With ?v=<banner version> (the add-in adds it) the image may be kept by email clients and
Cloudflare for a day: a new or edited banner gets a new address, so nothing stale is shown in
new emails. Without it, clients are asked to check back every time.

They must be public: email clients load images without any login.
"""
import io
from functools import lru_cache

from fastapi import APIRouter, Depends, Request
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse, Response
from PIL import Image
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.modules.signatures.renderers.html_utils import e
from app.modules.banners.services import banner_service
from app.modules.platform.services import settings_service
from app.modules.platform.services.storage_service import BANNER_SIZE, get_storage

router = APIRouter(prefix="/banner", tags=["live banner"])

# Email clients should check back rather than keep an old banner forever.
NO_STORE = {"Cache-Control": "no-cache, max-age=0, must-revalidate"}
# Versioned address (?v=): the version changes with every banner change, so it can be kept.
VERSIONED = {"Cache-Control": "public, max-age=86400"}
JPEG_QUALITY = 85


def _cache_headers(request: Request) -> dict:
    return VERSIONED if request.query_params.get("v") else NO_STORE


@lru_cache
def _blank_png() -> bytes:
    # Transparent and very wide: at the signature's width it collapses to a 1px strip.
    buf = io.BytesIO()
    Image.new("RGBA", banner_service.BLANK_BANNER_SIZE, (255, 255, 255, 0)).save(buf, format="PNG")
    return buf.getvalue()


@lru_cache(maxsize=8)
def _as_png(path: str, mtime_ns: int) -> bytes:
    """A WebP or GIF banner converted to PNG (classic Outlook can't show WebP). Cached per file
    version, since this address is loaded for every email opened."""
    with Image.open(path) as img:
        buf = io.BytesIO()
        img.convert("RGBA").save(buf, format="PNG", optimize=True)
    return buf.getvalue()


@lru_cache(maxsize=8)
def _for_email(path: str, mtime_ns: int) -> tuple[bytes, str]:
    """The banner at most BANNER_SIZE wide (sharp at the signature's 2x size), as a JPEG when it
    has no transparency (a fraction of the PNG's size) and as an optimised PNG otherwise."""
    with Image.open(path) as img:
        img.load()
        has_alpha = img.mode in ("RGBA", "LA", "PA") or (img.mode == "P" and "transparency" in img.info)
        rgba = img.convert("RGBA")
        opaque = not has_alpha or rgba.getchannel("A").getextrema()[0] == 255
        if rgba.width > BANNER_SIZE[0]:
            rgba = rgba.resize((BANNER_SIZE[0], max(1, round(rgba.height * BANNER_SIZE[0] / rgba.width))), Image.LANCZOS)
        buf = io.BytesIO()
        if opaque:
            rgba.convert("RGB").save(buf, format="JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
            return buf.getvalue(), "image/jpeg"
        rgba.save(buf, format="PNG", optimize=True)
        return buf.getvalue(), "image/png"


def _etag(banner) -> str:
    return f'"banner-{banner.id}-{int(banner.updated_at.timestamp())}"'


@router.get("/current.png")
def current_banner_image(request: Request, db: Session = Depends(get_db)):
    banner = banner_service.get_current_published_banner(db)
    headers = _cache_headers(request)
    if banner is None:
        return Response(_blank_png(), media_type="image/png", headers=headers)
    etag = _etag(banner)
    local = get_storage().local_file(banner.image_url)
    if local is not None:
        if local.suffix.lower() in (".png", ".jpg", ".jpeg"):
            return FileResponse(local, headers={**headers, "ETag": etag})
        png = _as_png(str(local), local.stat().st_mtime_ns)
        return Response(png, media_type="image/png", headers={**headers, "ETag": etag})
    # Externally hosted image: send the client there.
    return RedirectResponse(banner.image_url, status_code=302, headers=NO_STORE)


@router.get("/current.jpg")
def current_banner_image_light(request: Request, db: Session = Depends(get_db)):
    banner = banner_service.get_current_published_banner(db)
    headers = _cache_headers(request)
    if banner is None:
        return Response(_blank_png(), media_type="image/png", headers=headers)
    local = get_storage().local_file(banner.image_url)
    if local is None:
        return RedirectResponse(banner.image_url, status_code=302, headers=NO_STORE)
    data, media_type = _for_email(str(local), local.stat().st_mtime_ns)
    return Response(data, media_type=media_type, headers={**headers, "ETag": _etag(banner)})


@router.get("/current")
def current_banner_link(db: Session = Depends(get_db)):
    banner = banner_service.get_current_published_banner(db)
    app_settings = settings_service.get_app_settings(db)
    target = (banner.target_url if banner else None) or app_settings.company_website
    if target:
        return RedirectResponse(target, status_code=302, headers=NO_STORE)
    return HTMLResponse(
        f"<!DOCTYPE html><html><head><meta charset='utf-8'><title>{e(app_settings.company_name)}</title></head>"
        f"<body style='font-family:Arial,sans-serif;padding:40px;color:#374151'><h1>{e(app_settings.company_name)}</h1>"
        "<p>There is no current campaign.</p></body></html>",
        headers=NO_STORE,
    )
