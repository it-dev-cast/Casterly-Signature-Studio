"""Banner lifecycle and THE single source of truth for the current company banner."""
from datetime import datetime

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError, bad_request, conflict, not_found
from app.database.models import AuditAction, Banner, BannerStatus, User
from app.database.types import utcnow
from app.modules.signatures.renderers.banner import BANNER_WIDTH, render_banner_html
from app.modules.signatures.renderers.context import BannerView
from app.modules.banners.schemas.banner import BannerCreate, BannerFields, BannerUpdate
from app.modules.platform.services import audit_service
from app.modules.platform.services.storage_service import BANNER_SIZE, check_new_image_ref, image_size
from app.utils.urls import resolve_public_url


# --------------------------------------------------------------------------- #
# Current banner - the ONLY place that decides which banner is in signatures. #
# --------------------------------------------------------------------------- #
def is_standing(banner: Banner) -> bool:
    """The everyday banner: published with no start or end date. A banner with dates is a
    campaign (e.g. a festival) that shows only inside its window."""
    return banner.start_date is None and banner.end_date is None


def get_current_published_banner(db: Session, now: datetime | None = None) -> Banner | None:
    """The banner that belongs in every signature right now, or None.

    Several banners can be PUBLISHED: at most one standing banner (no dates) and any number of
    campaigns with date windows that don't overlap. A campaign inside its window wins; when none
    is running, the standing banner shows. So a festival banner can be published weeks ahead
    and the everyday banner comes back on its own when the festival ends.
    """
    now = now or utcnow()
    live = list(
        db.scalars(
            select(Banner).where(
                Banner.status == BannerStatus.PUBLISHED,
                or_(Banner.start_date.is_(None), Banner.start_date <= now),
                or_(Banner.end_date.is_(None), Banner.end_date > now),
            )
        ).unique().all()
    )
    if not live:
        return None
    campaigns = [b for b in live if not is_standing(b)]
    if campaigns:
        return max(campaigns, key=lambda b: (b.start_date or b.published_at or b.created_at, b.id))
    return live[0]


def effective_status(banner: Banner, now: datetime | None = None) -> BannerStatus:
    """Derive SCHEDULED / EXPIRED for a PUBLISHED banner from its date window."""
    if banner.status != BannerStatus.PUBLISHED:
        return banner.status
    now = now or utcnow()
    if banner.start_date and banner.start_date > now:
        return BannerStatus.SCHEDULED
    if banner.end_date and banner.end_date <= now:
        return BannerStatus.EXPIRED
    return BannerStatus.PUBLISHED


# ------------------------------ rendering --------------------------------- #
BLANK_BANNER_SIZE = (1200, 2)  # what /banner/current.png serves while no banner is published


def display_height(banner: Banner | None, width: int = BANNER_WIDTH) -> int | None:
    """Height in px of this banner shown `width` px wide, or None if its size can't be read."""
    if banner is None:
        w, h = BLANK_BANNER_SIZE
    else:
        size = image_size(banner.image_url)
        if size is None:
            return None  # hosted elsewhere or unreadable
        w, h = size
    return max(1, round(width * h / w))


def meets_size_rule(image_url: str) -> bool | None:
    """Is this banner image exactly BANNER_SIZE? None when it can't be read (hosted elsewhere)."""
    size = image_size(image_url)
    return None if size is None else size == BANNER_SIZE


def banner_view(banner: Banner | BannerFields) -> BannerView:
    # A fixed height only for a banner of the required size (960 x 240 shows at 480 x 120).
    # Older banners of other sizes keep the automatic height, so they are never squashed.
    height = BANNER_WIDTH * BANNER_SIZE[1] // BANNER_SIZE[0] if meets_size_rule(banner.image_url) else None
    return BannerView(
        title=banner.title,
        image_src=resolve_public_url(banner.image_url) or "",
        target_url=banner.target_url,
        height=height,
    )


def banner_html(banner: Banner | BannerFields) -> str:
    return render_banner_html(banner_view(banner))


def to_read(banner: Banner, current_id: int | None, *, with_html: bool = False) -> dict:
    data = {
        "id": banner.id,
        "name": banner.name,
        "title": banner.title,
        "description": banner.description,
        "image_url": banner.image_url,
        "image_public_url": resolve_public_url(banner.image_url) or "",
        # False: an older banner that isn't 960 x 240 (shown as a badge so admins replace it).
        "meets_size_rule": meets_size_rule(banner.image_url),
        "target_url": banner.target_url,
        "status": banner.status,
        "effective_status": effective_status(banner),
        "is_current": banner.id == current_id,
        "start_date": banner.start_date,
        "end_date": banner.end_date,
        "published_at": banner.published_at,
        "created_by": banner.created_by,
        "created_by_email": banner.creator.email if banner.creator else None,
        "created_at": banner.created_at,
        "updated_at": banner.updated_at,
    }
    if with_html:
        data["html"] = banner_html(banner)
    return data


def current_id(db: Session) -> int | None:
    current = get_current_published_banner(db)
    return current.id if current else None


# -------------------------------- queries --------------------------------- #
def list_banners(db: Session, status: BannerStatus | None = None, q: str | None = None) -> list[Banner]:
    stmt = select(Banner)
    if status in (BannerStatus.DRAFT, BannerStatus.ARCHIVED):
        stmt = stmt.where(Banner.status == status)
    elif status is not None:
        stmt = stmt.where(Banner.status == BannerStatus.PUBLISHED)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Banner.name.ilike(like), Banner.title.ilike(like)))
    banners = list(db.scalars(stmt.order_by(Banner.created_at.desc(), Banner.id.desc())).unique().all())
    if status in (BannerStatus.PUBLISHED, BannerStatus.SCHEDULED, BannerStatus.EXPIRED):
        banners = [b for b in banners if effective_status(b) == status]
    return banners


def get_banner(db: Session, banner_id: int, *, for_update: bool = False) -> Banner:
    stmt = select(Banner).where(Banner.id == banner_id)
    if for_update:
        stmt = stmt.with_for_update(of=Banner)
    banner = db.scalar(stmt)
    if banner is None:
        raise not_found("Banner")
    return banner


def get_published_row(db: Session) -> Banner | None:
    """The standing published banner (no dates), if any."""
    return db.scalar(
        select(Banner).where(
            Banner.status == BannerStatus.PUBLISHED, Banner.start_date.is_(None), Banner.end_date.is_(None)
        )
    )


def _windows_overlap(a: Banner, b: Banner) -> bool:
    a_start, a_end = a.start_date, a.end_date
    b_start, b_end = b.start_date, b.end_date
    return (a_end is None or b_start is None or b_start < a_end) and (b_end is None or a_start is None or a_start < b_end)


def _check_campaign_window(db: Session, banner: Banner, now: datetime) -> None:
    """A campaign may not overlap another published campaign that hasn't ended."""
    others = db.scalars(
        select(Banner)
        .where(Banner.status == BannerStatus.PUBLISHED, Banner.id != banner.id)
        .with_for_update(of=Banner)
    ).unique().all()
    for other in others:
        if is_standing(other) or (other.end_date is not None and other.end_date <= now):
            continue
        if _windows_overlap(banner, other):
            raise conflict(
                "BANNER_DATES_OVERLAP",
                f"These dates overlap '{other.name}', which is already published for that period. "
                "Change the dates or unpublish the other banner first.",
            )


# ------------------------------- mutations -------------------------------- #
def create_banner(db: Session, data: BannerCreate, actor: User) -> Banner:
    check_new_image_ref(data.image_url, "banner")
    banner = Banner(**data.model_dump(), status=BannerStatus.DRAFT, created_by=actor.id)
    db.add(banner)
    db.flush()
    audit_service.record(
        db, AuditAction.BANNER_CREATED, user_id=actor.id, entity_type="banner",
        entity_id=banner.id, description=f"Created banner '{banner.name}' as draft",
    )
    db.commit()
    db.refresh(banner)
    return banner


def update_banner(db: Session, banner_id: int, data: BannerUpdate, actor: User) -> Banner:
    banner = get_banner(db, banner_id)
    if banner.status == BannerStatus.ARCHIVED:
        raise conflict("BANNER_ARCHIVED", "Archived banners cannot be edited.")
    if data.image_url != banner.image_url:  # an unchanged older image keeps working
        check_new_image_ref(data.image_url, "banner")
    for name, value in data.model_dump().items():
        setattr(banner, name, value)
    if banner.status == BannerStatus.PUBLISHED:
        # Keep the publishing rules when a published banner's dates are edited.
        if is_standing(banner):
            other = db.scalar(
                select(Banner).where(
                    Banner.status == BannerStatus.PUBLISHED, Banner.id != banner.id,
                    Banner.start_date.is_(None), Banner.end_date.is_(None),
                )
            )
            if other is not None:
                db.rollback()
                raise conflict(
                    "STANDING_BANNER_EXISTS",
                    f"'{other.name}' is already the everyday banner. Give this banner dates, or unpublish '{other.name}' first.",
                )
        else:
            try:
                _check_campaign_window(db, banner, utcnow())
            except AppError:
                db.rollback()
                raise
    audit_service.record(
        db, AuditAction.BANNER_UPDATED, user_id=actor.id, entity_type="banner",
        entity_id=banner.id, description=f"Updated banner '{banner.name}'", obj=banner,
    )
    db.commit()
    db.refresh(banner)
    return banner


def publish_banner(db: Session, banner_id: int, actor: User) -> Banner:
    """Publish `banner_id`: as the standing banner (no dates) or as a dated campaign."""
    try:
        banner = get_banner(db, banner_id, for_update=True)
        if banner.status == BannerStatus.ARCHIVED:
            raise conflict("BANNER_ARCHIVED", "Archived banners cannot be published.")
        if banner.status == BannerStatus.PUBLISHED:
            raise conflict("ALREADY_PUBLISHED", "This banner is already published.")

        # 1. Validate the stored banner with the same rules used on create/update.
        try:
            BannerFields.model_validate(banner, from_attributes=True)
        except ValueError:
            raise bad_request("INVALID_BANNER", "This banner is incomplete or invalid. Edit it before publishing.") from None
        now = utcnow()
        if banner.end_date and banner.end_date <= now:
            raise bad_request("BANNER_EXPIRED", "This banner's end date has already passed.")

        # 2-3. A standing banner replaces the previous standing one (kept as a draft for
        # history). A campaign with dates replaces nothing: it shows only in its window and the
        # standing banner returns afterwards; it may not overlap another published campaign.
        if is_standing(banner):
            previous = db.scalar(
                select(Banner)
                .where(Banner.status == BannerStatus.PUBLISHED, Banner.start_date.is_(None), Banner.end_date.is_(None))
                .with_for_update(of=Banner)
            )
            if previous is not None:
                previous.status = BannerStatus.DRAFT
                db.flush()  # free the single-standing unique index before promoting
                audit_service.record(
                    db, AuditAction.BANNER_UNPUBLISHED, user_id=actor.id, entity_type="banner",
                    entity_id=previous.id, description=f"Unpublished '{previous.name}' (replaced by '{banner.name}')",
                )
        else:
            _check_campaign_window(db, banner, now)

        # 4-6. Publish, stamp and audit.
        banner.status = BannerStatus.PUBLISHED
        banner.published_at = now
        audit_service.record(
            db, AuditAction.BANNER_PUBLISHED, user_id=actor.id, entity_type="banner",
            entity_id=banner.id, description=f"Published banner '{banner.name}'",
        )
        db.commit()  # 7.
    except IntegrityError:
        db.rollback()
        raise conflict("PUBLISH_CONFLICT", "Another banner was published at the same time. Please try again.") from None
    except AppError:
        db.rollback()
        raise
    db.refresh(banner)
    return banner


def unpublish_banner(db: Session, banner_id: int, actor: User) -> Banner:
    banner = get_banner(db, banner_id)
    if banner.status != BannerStatus.PUBLISHED:
        raise conflict("NOT_PUBLISHED", "Only a published banner can be unpublished.")
    banner.status = BannerStatus.DRAFT
    audit_service.record(
        db, AuditAction.BANNER_UNPUBLISHED, user_id=actor.id, entity_type="banner",
        entity_id=banner.id, description=f"Unpublished banner '{banner.name}'",
    )
    db.commit()
    db.refresh(banner)
    return banner


def archive_banner(db: Session, banner_id: int, actor: User) -> Banner:
    banner = get_banner(db, banner_id)
    if banner.status == BannerStatus.ARCHIVED:
        raise conflict("ALREADY_ARCHIVED", "This banner is already archived.")
    was_published = banner.status == BannerStatus.PUBLISHED
    banner.status = BannerStatus.ARCHIVED  # an archived banner can never be current
    suffix = " (it was published and has been removed from signatures)" if was_published else ""
    audit_service.record(
        db, AuditAction.BANNER_ARCHIVED, user_id=actor.id, entity_type="banner",
        entity_id=banner.id, description=f"Archived banner '{banner.name}'{suffix}",
    )
    db.commit()
    db.refresh(banner)
    return banner


def delete_banner(db: Session, banner_id: int, actor: User) -> None:
    banner = get_banner(db, banner_id)
    if banner.status == BannerStatus.PUBLISHED:
        raise conflict("BANNER_PUBLISHED", "Unpublish this banner before deleting it.")
    name = banner.name
    db.delete(banner)
    audit_service.record(
        db, AuditAction.BANNER_DELETED, user_id=actor.id, entity_type="banner",
        entity_id=banner_id, description=f"Deleted banner '{name}'",
    )
    db.commit()
