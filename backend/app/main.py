import logging
import os
from datetime import datetime, timezone
from pathlib import Path

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.staticfiles import StaticFiles

from app import branding
from app.modules.platform.routes import audit, overview, settings, uploads
from app.modules.identity.routes import auth
from app.modules.banners.routes import banners, live_banner
from app.modules.employees.routes import employees
from app.modules.outlook.routes import app_icon, installer, outlook_addin, setup
from app.modules.integrations.routes import integrations
from app.modules.signatures.routes import signatures, templates
from app.core.config import get_settings
from app.core import observability, rate_limit
from app.core.errors import register_exception_handlers
from app.core.observability import setup_logging
from sqlalchemy import text

from app.database.database import SessionLocal
from app.modules.integrations.services import core_sync
from app.utils.static_files import RevalidatingStaticFiles

setup_logging()
APP_VERSION = "1.1.0"
# Build stamp: set at build time (Docker ARG / Coolify SOURCE_COMMIT); start time otherwise.
BUILD_COMMIT = os.environ.get("SOURCE_COMMIT") or os.environ.get("GIT_COMMIT") or None
BUILD_TIME = os.environ.get("BUILD_TIMESTAMP") or datetime.now(timezone.utc).isoformat(timespec="seconds")


def create_app() -> FastAPI:
    config = get_settings()
    outlook_addin.warn_if_unusable_public_url()

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        # Keep employees in sync with Nexus Core while the server runs (if configured).
        stop = core_sync.start_background_sync(SessionLocal) if config.nexus_enabled else None
        yield
        if stop is not None:
            stop.set()

    # Docs are served by hand so they work behind a proxy that strips a sub-path (ROOT_PATH).
    # FastAPI's own root_path would also break the StaticFiles mounts in that setup.
    app = FastAPI(title=config.app_name, version="1.0.0", docs_url=None, openapi_url="/api/openapi.json",
                  lifespan=lifespan)

    @app.get("/api/docs", include_in_schema=False)
    def docs():
        return get_swagger_ui_html(openapi_url=f"{config.root_path.rstrip('/')}/api/openapi.json",
                                   title=f"{config.app_name} - API docs")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=["Content-Disposition", "X-Casterly-Signature-Mode", "X-Casterly-Disable-Client-Signature"],
    )
    register_exception_handlers(app)
    rate_limit.install(app)
    observability.install(app)  # outermost: every reply (429s included) carries X-Request-ID

    # One set of routes under /api (used by the screens and installed Outlook add-ins) and the same
    # routes under /api/v1 (versioned path, Nexus standard). /api/v1 is left out of the API docs.
    api = APIRouter()
    for module in (auth, employees, banners, installer, signatures, templates, overview, audit, settings, uploads,
                   integrations):
        api.include_router(module.router)
    api.include_router(integrations.core_router)
    api.include_router(auth.theme_router)
    api.include_router(settings.branding_router)
    api.include_router(installer.public_router)
    api.include_router(setup.admin_router)
    api.include_router(outlook_addin.admin_router)

    @api.get("/health", tags=["health"])
    def health():
        """Liveness: the process answers. Version and build stamp included."""
        return {"success": True, "data": {"status": "ok", "version": APP_VERSION,
                                          "build_commit": BUILD_COMMIT, "build_time": BUILD_TIME}}

    @api.get("/readiness", tags=["health"])
    def readiness():
        """Readiness: the database answers."""
        try:
            with SessionLocal() as db:
                db.execute(text("SELECT 1"))
        except Exception:  # noqa: BLE001 -- any DB failure means not ready
            from fastapi.responses import JSONResponse
            return JSONResponse(status_code=503, content={"success": False, "error": {
                "code": "NOT_READY", "message": "Database not reachable.",
                "trace_id": observability.current_request_id()}})
        return {"success": True, "data": {"status": "ready", "database": "ok"}}

    app.include_router(api, prefix="/api")
    app.include_router(api, prefix="/api/v1", include_in_schema=False)
    app.include_router(live_banner.router)  # public /banner/current(.png)
    app.include_router(outlook_addin.router)  # public Outlook add-in files + signature
    app.include_router(app_icon.router)  # app icon from Nexus Core, before the /static mount
    app.include_router(setup.public_router)  # public /setup/<key> page for employees

    upload_dir = Path(config.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/uploads", RevalidatingStaticFiles(directory=upload_dir), name="uploads")
    app.mount("/static", StaticFiles(directory=branding.STATIC_DIR), name="static")
    return app


app = create_app()
