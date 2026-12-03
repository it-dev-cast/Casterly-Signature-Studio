import json
from datetime import date, datetime
from enum import Enum

from sqlalchemy import func, inspect, or_, select
from sqlalchemy.orm import Session, joinedload

from app.database.models import AuditAction, AuditLog


def record(
    db: Session,
    action: AuditAction,
    *,
    user_id: int | None,
    entity_type: str | None = None,
    entity_id: int | str | None = None,
    description: str | None = None,
    obj=None,
) -> AuditLog:
    """Add an audit entry to the current transaction (the caller commits).

    Pass `obj` (the changed row, before it is flushed) to also keep the before / after values of
    every changed field. Secrets are never kept; long texts are shortened."""
    found = changes_of(obj) if obj is not None else None
    log = AuditLog(
        user_id=user_id,
        action=action.value,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        description=description,
        changes=json.dumps(found, ensure_ascii=False) if found else None,
    )
    db.add(log)
    return log


# Never recorded (secrets) or not worth recording (bookkeeping).
_SKIP = {"password_hash", "hashed_password", "secret", "api_key", "created_at", "updated_at", "nexus_synced_at"}
_MAX_TEXT = 200


def _plain(value):
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, str) and len(value) > _MAX_TEXT:
        return value[:_MAX_TEXT] + "…"
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    return str(value)


def changes_of(obj) -> dict:
    """{field: [old, new]} for the unflushed changes of a mapped object."""
    out: dict = {}
    state = inspect(obj)
    for attr in state.mapper.column_attrs:
        key = attr.key
        if key in _SKIP:
            continue
        hist = state.attrs[key].history
        if not hist.has_changes():
            continue
        old = hist.deleted[0] if hist.deleted else None
        new = hist.added[0] if hist.added else None
        if old != new:
            out[key] = [_plain(old), _plain(new)]
    return out


def list_logs(
    db: Session,
    *,
    page: int = 1,
    page_size: int = 25,
    action: str | None = None,
    entity_type: str | None = None,
    q: str | None = None,
) -> tuple[list[AuditLog], int]:
    stmt = select(AuditLog)
    if action:
        stmt = stmt.where(AuditLog.action == action)
    if entity_type:
        stmt = stmt.where(AuditLog.entity_type == entity_type)
    if q:
        stmt = stmt.where(or_(AuditLog.description.ilike(f"%{q}%"), AuditLog.action.ilike(f"%{q}%")))
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = db.scalars(
        stmt.options(joinedload(AuditLog.user))
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return list(items), total


def to_read(log: AuditLog) -> dict:
    return {
        "id": log.id,
        "user_id": log.user_id,
        "user_email": log.user.email if log.user else None,
        "action": log.action,
        "entity_type": log.entity_type,
        "entity_id": log.entity_id,
        "description": log.description,
        "changes": json.loads(log.changes) if log.changes else None,
        "created_at": log.created_at,
    }
