from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import AuthContext, get_auth_context, get_current_user
from app.database.database import get_db
from app.database.models import User
from app.core.config import get_settings
from app.core.errors import AppError
from app.modules.identity.schemas.auth import AuthOptions, LoginRequest, LoginResponse, MeResponse, SsoExchangeRequest
from app.modules.identity.services.core_sso import CoreSsoError, exchange_code
from app.core.responses import ApiResponse, ok
from app.modules.identity.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _me(user: User) -> dict:
    return {"user": user, "employee": user.employee}


@router.post("/login", response_model=ApiResponse[LoginResponse])
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user, token, expires = auth_service.authenticate(db, body.email, body.password, body.remember_me)
    return ok({**_me(user), "access_token": token, "token_type": "bearer", "expires_at": expires})


@router.get("/me", response_model=ApiResponse[MeResponse])
def me(user: User = Depends(get_current_user)):
    return ok(_me(user))


@router.post("/logout", response_model=ApiResponse[dict])
def logout(ctx: AuthContext = Depends(get_auth_context), db: Session = Depends(get_db)):
    auth_service.logout(db, ctx.user, ctx.jti, ctx.expires_at)
    return ok({"message": "Signed out."})


@router.get("/options", response_model=ApiResponse[AuthOptions])
def options():
    """Public: which sign-in methods the login page offers."""
    s = get_settings()
    return ok({
        "core_sso_enabled": s.core_sso_active,
        "core_login_url": f"{s.core_url}/login" if s.core_sso_active else None,
        "core_app_code": s.core_app_code,
        "local_login_enabled": s.local_login_enabled,
    })


@router.post("/sso/exchange", response_model=ApiResponse[LoginResponse])
def sso_exchange(body: SsoExchangeRequest, db: Session = Depends(get_db)):
    """Sign in through Nexus Core. Core decides who may use Signature Studio and with which role."""
    try:
        identity = exchange_code(body.code, body.code_verifier, body.redirect_uri)
    except CoreSsoError as exc:
        raise AppError(exc.status_code, exc.code, exc.message) from None
    user, token, expires = auth_service.sso_sign_in(db, identity)
    return ok({**_me(user), "access_token": token, "token_type": "bearer", "expires_at": expires})


theme_router = APIRouter(tags=["theme"])


@theme_router.get("/theme")
def theme():
    """Public: the Nexus Core theme for this app (null = keep the built-in colours)."""
    from app.modules.platform.services.core_theme import current_theme

    t = current_theme()
    return ok({"source": "core" if t else "built-in", "theme": t})
