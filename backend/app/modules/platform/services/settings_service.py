from sqlalchemy.orm import Session

from app.database.models import AppSettings, AuditAction, User
from app.modules.platform.schemas.misc import SettingsUpdate
from app.modules.platform.services import audit_service

SETTINGS_ID = 1


def get_app_settings(db: Session) -> AppSettings:
    row = db.get(AppSettings, SETTINGS_ID)
    if row is None:
        row = AppSettings(id=SETTINGS_ID, company_name="Your Company")
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def update_app_settings(db: Session, data: SettingsUpdate, actor: User) -> AppSettings:
    row = get_app_settings(db)
    logo_toggled = data.show_logo_in_signature != row.show_logo_in_signature
    replace_toggled = data.addin_replace_outlook_signature != row.addin_replace_outlook_signature
    values = data.model_dump()
    for optional in ("addin_disable_outlook_signature", "addin_deployed_for_everyone"):
        if values[optional] is None:
            del values[optional]  # not sent: keep the current value
    disable_toggled = values.get("addin_disable_outlook_signature", row.addin_disable_outlook_signature) \
        != row.addin_disable_outlook_signature
    deployed_toggled = values.get("addin_deployed_for_everyone", row.addin_deployed_for_everyone) \
        != row.addin_deployed_for_everyone
    for name, value in values.items():
        setattr(row, name, value)
    note = ""
    if logo_toggled:
        note = " (company logo in signatures turned " + ("on)" if row.show_logo_in_signature else "off)")
    if replace_toggled:
        note += (" (Outlook add-in now replaces employees' own default signatures)" if row.addin_replace_outlook_signature
                 else " (Outlook add-in now keeps employees' own default signatures)")
    if disable_toggled:
        note += (" (Outlook add-in now switches off employees' own Outlook signatures)"
                 if row.addin_disable_outlook_signature else " (Outlook add-in no longer switches off own signatures)")
    if deployed_toggled:
        note += (" (Outlook add-in marked as installed for everyone)" if row.addin_deployed_for_everyone
                 else " (Outlook add-in no longer marked as installed for everyone)")
    audit_service.record(
        db, AuditAction.SETTINGS_UPDATED, user_id=actor.id, entity_type="settings",
        entity_id=SETTINGS_ID, description="Updated company settings" + note, obj=row,
    )
    db.commit()
    db.refresh(row)
    return row
