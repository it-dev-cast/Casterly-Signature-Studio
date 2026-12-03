from datetime import datetime

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
import secrets

from sqlalchemy import func

from app.core.security import create_access_token, hash_password, verify_password
from app.database.models import AuditAction, Employee, RevokedToken, User, UserRole
from app.database.types import utcnow
from app.modules.platform.services import audit_service


def authenticate(db: Session, email: str, password: str, remember_me: bool) -> tuple[User, str, datetime]:
    if not get_settings().local_login_enabled:
        raise AppError(403, "LOCAL_LOGIN_DISABLED", "Sign in with Nexus Core.")
    user = db.scalar(select(User).where(User.email == email.lower().strip()))
    # verify_password runs even when the user is missing to avoid timing-based user enumeration.
    if not verify_password(password, user.password_hash if user else None) or user is None:
        raise AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.")
    if not user.is_active or (user.employee is not None and not user.employee.is_active):
        raise AppError(403, "ACCOUNT_DISABLED", "Your account has been deactivated. Contact your administrator.")

    token, _, expires = create_access_token(user.id, user.role.value, remember_me)
    audit_service.record(
        db, AuditAction.LOGIN, user_id=user.id, entity_type="user", entity_id=user.id,
        description=f"{user.email} signed in",
    )
    db.commit()
    return user, token, expires


def logout(db: Session, user: User, jti: str, expires_at: datetime) -> None:
    # Housekeeping: drop deny-list entries for tokens that have expired anyway.
    db.execute(delete(RevokedToken).where(RevokedToken.expires_at < utcnow()))
    if db.get(RevokedToken, jti) is None:
        db.add(RevokedToken(jti=jti, expires_at=expires_at))
    audit_service.record(
        db, AuditAction.LOGOUT, user_id=user.id, entity_type="user", entity_id=user.id,
        description=f"{user.email} signed out",
    )
    db.commit()


def is_revoked(db: Session, jti: str) -> bool:
    return db.get(RevokedToken, jti) is not None


# Core app role -> Signature Studio role (Core is the master; CAS-IT-SIG-2026-001 A3).
CORE_ROLE_MAP = {"admin": UserRole.ADMIN, "employee": UserRole.EMPLOYEE}


def sso_sign_in(db: Session, identity) -> tuple[User, str, datetime]:
    """Sign-in through Nexus Core (app.modules.identity.services.core_sso). Creates the account on first sign-in,
    keeps the role in step with Core and links the employee record with the same email."""
    if not identity.is_active:
        raise AppError(403, "ACCOUNT_DISABLED", "Your Nexus Core account is inactive.")
    role = CORE_ROLE_MAP.get((identity.app_role or "").strip().lower())
    if role is None:
        raise AppError(403, "NO_APP_ROLE",
                       "You have no Signature Studio role yet. Ask an administrator to give you access in Nexus Core.")

    email = identity.email.strip().lower()
    user = db.scalar(select(User).where(func.lower(User.email) == email))
    employee = db.scalar(select(Employee).where(func.lower(Employee.email) == email))
    if user is None and employee is not None and employee.user is not None:
        user = employee.user  # login email differs in case/history; the linked account wins
    if user is None:
        # No usable password: sign-in is through Core.
        user = User(email=email, password_hash=hash_password(secrets.token_urlsafe(32)), role=role)
        db.add(user)
        db.flush()
    elif not user.is_active:
        raise AppError(403, "ACCOUNT_DISABLED", "Your Signature Studio account is deactivated. Contact your administrator.")
    elif user.role != role:
        audit_service.record(
            db, AuditAction.LOGIN, user_id=user.id, entity_type="user", entity_id=user.id,
            description=f"{user.email} role changed {user.role.value} -> {role.value} by Nexus Core",
        )
        user.role = role
    if employee is not None:
        if not employee.is_active:
            raise AppError(403, "ACCOUNT_DISABLED", "Your account has been deactivated. Contact your administrator.")
        if employee.user_id is None:
            employee.user_id = user.id
    token, _, expires = create_access_token(user.id, user.role.value, False)
    audit_service.record(
        db, AuditAction.LOGIN, user_id=user.id, entity_type="user", entity_id=user.id,
        description=f"{user.email} signed in with Nexus Core",
    )
    db.commit()
    db.refresh(user)
    return user, token, expires
