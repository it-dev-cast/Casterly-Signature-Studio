"""Casterly Outlook add-in (new Outlook, Outlook on the web, classic Outlook, Outlook on iOS/Android).

Pasted signatures are a snapshot: Outlook stores its own copy, so banner changes never
reach them. This add-in instead runs on every "new email / reply / forward" and inserts a
freshly generated signature, so the current banner is always used.

    GET /outlook-addin/manifest.xml     the add-in manifest. Employees download it (?download=true)
                                        and add it in Outlook > My Add-ins > Add a custom add-in > Add from File
    GET /outlook-addin/commands.html    runtime page loaded by new Outlook / web
    GET /outlook-addin/launchevent.js   the event handler (also used by classic Outlook)
    GET /api/outlook/signature?email=   signature HTML for the signed-in Outlook user

All of these are public: Outlook loads them without any Signature Studio login. The
signature endpoint only returns what is sent in every email anyway, for ACTIVE employees.
Outlook requires every URL in the manifest to be public HTTPS; all of them are built from
PUBLIC_BASE_URL, so the manifest, runtime files, icons, signature API and banner always agree.

Classic Outlook for Windows does not use this add-in for its saved signature: employees run
the per-employee installer instead (app/modules/outlook/services/installer.py).
"""
import logging

from fastapi import APIRouter, Depends, Query
from fastapi.responses import HTMLResponse, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.database.database import get_db
from app.core.dependencies import require_admin
from app.database.models import AuditAction, AuditLog, Employee, OutlookAddinStatus, User
from app.database.types import utcnow
from app.modules.employees.services import employee_service
from app.modules.platform.services import settings_service
from app.modules.signatures.services import signature_service
from app.utils.urls import is_temporary_tunnel, outlook_url_problem

logger = logging.getLogger("signature_studio.outlook")

ADDIN_ID = "3c2fd8a4-20c3-4340-98ad-515e118a4626"  # fixed, so re-adding replaces the old copy
ADDIN_VERSION_BASE = "1.2"  # 1.2: Outlook on iOS/Android (MobileFormFactor)


def addin_version(base: str) -> str:
    """Version changes whenever the add-in changes: its server address, manifest or runtime files.

    Outlook caches add-in manifests by id + version; if the address changes (e.g. a new
    public URL) but the version doesn't, Outlook keeps loading files from the old address.
    The same goes for a changed button or event, and Outlook also keeps running cached
    runtime files, so the whole manifest plus launchevent.js and commands.html are hashed.
    """
    import zlib

    content = _manifest_template(base) + LAUNCH_EVENT_JS + COMMANDS_HTML
    return f"{ADDIN_VERSION_BASE}.{zlib.crc32(content.encode()) % 60000}.0"

router = APIRouter(tags=["outlook add-in"])
admin_router = APIRouter(tags=["outlook add-in"])
NO_CACHE = {"Cache-Control": "no-cache, max-age=0"}


def _base() -> str:
    return get_settings().public_base_url


def warn_if_unusable_public_url() -> None:
    """Logged at startup: an add-in manifest built from a bad PUBLIC_BASE_URL won't install."""
    base = _base()
    problem = outlook_url_problem(base)
    if problem:
        logger.warning("PUBLIC_BASE_URL=%s cannot be used by the Outlook add-in: %s. Setup links, the classic "
                       "Outlook installer and signature downloads still work; the add-in needs the public "
                       "https:// address of this server.", base, problem)
    elif is_temporary_tunnel(base):
        logger.warning("PUBLIC_BASE_URL=%s is a Cloudflare quick tunnel: it changes whenever the tunnel restarts, "
                       "and setup links, installed add-ins and installers made with an older address stop "
                       "working. Re-send setup links after every restart.", base)


# ------------------------------------------------------------------ signature --
MODE_HEADER = "X-Casterly-Signature-Mode"  # "keep" | "replace" (see AppSettings.addin_replace_outlook_signature)
DISABLE_HEADER = "X-Casterly-Disable-Client-Signature"  # "true" | "false" (AppSettings.addin_disable_outlook_signature)


def _find_employee(db: Session, email: str) -> Employee | None:
    return db.scalar(select(Employee).where(func.lower(Employee.email) == email.strip().lower()))


@router.get("/api/outlook/signature", response_class=HTMLResponse)
def outlook_signature(email: str = Query(..., min_length=3, max_length=255), db: Session = Depends(get_db)):
    employee = _find_employee(db, email)
    if employee is None or not employee.is_active:
        raise AppError(404, "EMPLOYEE_NOT_FOUND", "No active Signature Studio employee uses this email address.")
    # Called on every new email, so it is deliberately not written to the audit log.
    # versioned_banner: the banner URL changes with each new or edited banner, so Outlook's image
    # cache can't keep showing the old one.
    result = signature_service.generate_employee_signature(db, employee.id, live_banner=True,
                                                           versioned_banner=True)
    app_settings = settings_service.get_app_settings(db)
    mode = "replace" if app_settings.addin_replace_outlook_signature else "keep"
    disable = "true" if app_settings.addin_disable_outlook_signature else "false"
    return HTMLResponse(result.html, headers={"Cache-Control": "no-store", MODE_HEADER: mode, DISABLE_HEADER: disable})


REPORT_STATUSES = {"inserted", "kept_outlook_default", "error"}


@router.get("/api/outlook/report", status_code=204)
def outlook_report(
    email: str = Query("", max_length=255),
    source: str = Query("", max_length=20),
    status: str = Query("", max_length=30),
    detail: str = Query("", max_length=500),
    host: str = Query("", max_length=100),
    outlook_default: str = Query("", max_length=10),  # "true" | "false" | "" (unknown)
    display_name: str = Query("", max_length=200),  # Office.js userProfile.displayName
    db: Session = Depends(get_db),
):
    """What the add-in did in this Outlook. Stored per employee (one row, updated in place)."""
    logger.info(
        "Outlook add-in report: email=%s name=%s source=%s status=%s outlook_default=%s host=%s detail=%s",
        email, display_name, source, status, outlook_default, host, detail,
    )
    employee = _find_employee(db, email) if email else None
    if employee is None or status not in REPORT_STATUSES:
        return Response(status_code=204)
    now = utcnow()
    row = db.get(OutlookAddinStatus, employee.id)
    if row is None:
        row = OutlookAddinStatus(employee_id=employee.id, last_seen_at=now, last_source="", last_status="")
        db.add(row)
    row.last_seen_at = now
    row.last_source = source[:20] or "auto"
    row.last_status = status
    row.last_detail = detail or None
    row.host = host or None
    row.outlook_display_name = display_name or None
    row.outlook_default_enabled = {"true": True, "false": False}.get(outlook_default)
    if status == "inserted":
        row.last_inserted_at = now
    db.commit()
    return Response(status_code=204)


# ------------------------------------------------------------------ add-in files --
def manifest_xml(base: str) -> str:
    return _manifest_template(base).replace(VERSION_PLACEHOLDER, addin_version(base))


VERSION_PLACEHOLDER = "__VERSION__"


def _manifest_template(base: str) -> str:
    icon = f"{base}/static/brand/icon"
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
           xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
           xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"
           xmlns:mailappor="http://schemas.microsoft.com/office/mailappversionoverrides/1.0"
           xsi:type="MailApp">
  <Id>{ADDIN_ID}</Id>
  <Version>{VERSION_PLACEHOLDER}</Version>
  <ProviderName>Casterly Private Limited</ProviderName>
  <DefaultLocale>en-US</DefaultLocale>
  <DisplayName DefaultValue="Casterly Signatures"/>
  <Description DefaultValue="Adds your up-to-date Casterly email signature to new emails, replies and forwards."/>
  <IconUrl DefaultValue="{icon}-64.png"/>
  <HighResolutionIconUrl DefaultValue="{icon}-128.png"/>
  <SupportUrl DefaultValue="{base}/outlook-addin/commands.html"/>
  <AppDomains>
    <AppDomain>{base}</AppDomain>
  </AppDomains>
  <Hosts>
    <Host Name="Mailbox"/>
  </Hosts>
  <Requirements>
    <Sets>
      <Set Name="Mailbox" MinVersion="1.1"/>
    </Sets>
  </Requirements>
  <FormSettings>
    <Form xsi:type="ItemRead">
      <DesktopSettings>
        <SourceLocation DefaultValue="{base}/outlook-addin/commands.html"/>
        <RequestedHeight>250</RequestedHeight>
      </DesktopSettings>
    </Form>
  </FormSettings>
  <Permissions>ReadWriteItem</Permissions>
  <Rule xsi:type="RuleCollection" Mode="Or">
    <Rule xsi:type="ItemIs" ItemType="Message" FormType="Read"/>
  </Rule>
  <DisableEntityHighlighting>false</DisableEntityHighlighting>
  <VersionOverrides xmlns="http://schemas.microsoft.com/office/mailappversionoverrides" xsi:type="VersionOverridesV1_0">
    <VersionOverrides xmlns="http://schemas.microsoft.com/office/mailappversionoverrides/1.1" xsi:type="VersionOverridesV1_1">
      <!-- 1.5, not 1.10: Outlook on iOS/Android only supports up to 1.5 and ignores this whole
           section otherwise. Its launch events still get setSignatureAsync. Current desktop and
           web Outlook support 1.10+, so they behave as before. -->
      <Requirements>
        <bt:Sets DefaultMinVersion="1.5">
          <bt:Set Name="Mailbox"/>
        </bt:Sets>
      </Requirements>
      <Hosts>
        <Host xsi:type="MailHost">
          <Runtimes>
            <!-- new Outlook / web use the HTML page; classic Outlook on Windows uses the JS file -->
            <Runtime resid="WebViewRuntime.Url">
              <Override type="javascript" resid="JSRuntime.Url"/>
            </Runtime>
          </Runtimes>
          <DesktopFormFactor>
            <FunctionFile resid="WebViewRuntime.Url"/>
            <ExtensionPoint xsi:type="LaunchEvent">
              <LaunchEvents>
                <LaunchEvent Type="OnNewMessageCompose" FunctionName="onNewMessageComposeHandler"/>
              </LaunchEvents>
              <SourceLocation resid="WebViewRuntime.Url"/>
            </ExtensionPoint>
            <!-- Manual fallback: a button in the compose window (works on every account type) -->
            <ExtensionPoint xsi:type="MessageComposeCommandSurface">
              <OfficeTab id="TabDefault">
                <Group id="casterlyComposeGroup">
                  <Label resid="Group.Label"/>
                  <Control xsi:type="Button" id="casterlyInsertSignature">
                    <Label resid="Insert.Label"/>
                    <Supertip>
                      <Title resid="Insert.Label"/>
                      <Description resid="Insert.Tooltip"/>
                    </Supertip>
                    <Icon>
                      <bt:Image size="16" resid="Icon.16x16"/>
                      <bt:Image size="32" resid="Icon.32x32"/>
                      <bt:Image size="80" resid="Icon.80x80"/>
                    </Icon>
                    <Action xsi:type="ExecuteFunction">
                      <FunctionName>insertCasterlySignature</FunctionName>
                    </Action>
                  </Control>
                </Group>
              </OfficeTab>
            </ExtensionPoint>
          </DesktopFormFactor>
          <!-- Outlook on iOS/Android: automatic only (no compose button), via commands.html -->
          <MobileFormFactor>
            <ExtensionPoint xsi:type="LaunchEvent">
              <LaunchEvents>
                <LaunchEvent Type="OnNewMessageCompose" FunctionName="onNewMessageComposeHandler"/>
              </LaunchEvents>
              <SourceLocation resid="WebViewRuntime.Url"/>
            </ExtensionPoint>
          </MobileFormFactor>
        </Host>
      </Hosts>
      <Resources>
        <bt:Images>
          <bt:Image id="Icon.16x16" DefaultValue="{icon}-16.png"/>
          <bt:Image id="Icon.32x32" DefaultValue="{icon}-32.png"/>
          <bt:Image id="Icon.80x80" DefaultValue="{icon}-80.png"/>
        </bt:Images>
        <bt:Urls>
          <bt:Url id="WebViewRuntime.Url" DefaultValue="{base}/outlook-addin/commands.html"/>
          <bt:Url id="JSRuntime.Url" DefaultValue="{base}/outlook-addin/launchevent.js"/>
        </bt:Urls>
        <bt:ShortStrings>
          <bt:String id="Group.Label" DefaultValue="Casterly"/>
          <bt:String id="Insert.Label" DefaultValue="Insert Casterly signature"/>
        </bt:ShortStrings>
        <bt:LongStrings>
          <bt:String id="Insert.Tooltip" DefaultValue="Adds your up-to-date Casterly signature with the current banner."/>
        </bt:LongStrings>
      </Resources>
    </VersionOverrides>
  </VersionOverrides>
</OfficeApp>
"""


LAUNCH_EVENT_JS = """// Casterly Signatures - adds the up-to-date signature to emails.
// Runs automatically when a new email / reply / forward opens, and from the
// "Insert Casterly signature" button in the compose window.
//
// Fast path: the last signature is kept on this device and inserted at once; the latest one is
// fetched at the same time and, if anything changed, replaces it straight away. So a change in
// Signature Studio is never missed, and nobody waits for the network.
// setSignatureAsync replaces any signature already in the email, so there is no duplicate.
// The user's own Outlook signature is switched off only when an admin turned that on in
// Signature Studio (X-Casterly-Disable-Client-Signature), never otherwise.
var SIGNATURE_API = "__BASE__/api/outlook/signature";
var REPORT_API = "__BASE__/api/outlook/report";
var FETCH_TIMEOUT_MS = 8000;
var REPORT_WAIT_MS = 1500;

// The signed-in Outlook user: their email picks the employee (Microsoft user -> employee ->
// signature); their display name (e.g. "Rajatha") is shown in messages and reported.
function currentUser() {
  var profile = Office.context.mailbox.userProfile;
  return { email: profile.emailAddress, name: profile.displayName || profile.emailAddress };
}

function describe(error) {
  if (!error) return "";
  return String((error.name ? error.name + ": " : "") + (error.message || error)).substring(0, 400);
}

// ---- storage on this device (OfficeRuntime.storage where available, else localStorage) ----
function storeGet(key) {
  try {
    if (typeof OfficeRuntime !== "undefined" && OfficeRuntime.storage) {
      return OfficeRuntime.storage.getItem(key).then(function (v) { return v ? JSON.parse(v) : null; },
                                                     function () { return null; });
    }
  } catch (e) {}
  try {
    var v = localStorage.getItem(key);
    return Promise.resolve(v ? JSON.parse(v) : null);
  } catch (e) {
    return Promise.resolve(null);
  }
}

function storeSet(key, value) {
  var text = JSON.stringify(value);
  try {
    if (typeof OfficeRuntime !== "undefined" && OfficeRuntime.storage) {
      return OfficeRuntime.storage.setItem(key, text).then(function () {}, function () {});
    }
  } catch (e) {}
  try { localStorage.setItem(key, text); } catch (e) {}
  return Promise.resolve();
}

function signatureKey() { return "casterly.signature." + currentUser().email.toLowerCase(); }
function reportKey() { return "casterly.report." + currentUser().email.toLowerCase(); }

// ---- report what happened (used for the Coverage screen) ----
function sendReport(source, status, outlookDefault, error) {
  var host = "";
  try { host = Office.context.diagnostics.platform + " " + Office.context.diagnostics.version; } catch (e) {}
  var user = currentUser();
  var params = "email=" + encodeURIComponent(user.email) + "&display_name=" + encodeURIComponent(user.name) +
    "&source=" + source + "&status=" + status + "&host=" + encodeURIComponent(host) +
    "&outlook_default=" + (outlookDefault === null ? "" : String(outlookDefault)) +
    "&detail=" + encodeURIComponent(describe(error));
  return fetch(REPORT_API + "?" + params, { cache: "no-store" }).then(function () {}, function () {});
}

function today() { return new Date().toISOString().substring(0, 10); }

// Reports once a day per device, and whenever the outcome changes or something fails, so the
// Coverage screen stays current without slowing down every email. `then` runs when done or
// after REPORT_WAIT_MS, whichever comes first (Outlook waits for the add-in until `then`).
function report(source, status, outlookDefault, error, then) {
  var finished = false;
  var finish = function () { if (!finished) { finished = true; then(); } };
  storeGet(reportKey()).then(function (last) {
    var mark = { day: today(), status: status, outlookDefault: outlookDefault };
    var needed = source !== "auto" || status === "error" || !last || last.day !== mark.day ||
      last.status !== mark.status || last.outlookDefault !== mark.outlookDefault;
    if (!needed) return finish();
    setTimeout(finish, REPORT_WAIT_MS);  // never hold Outlook up for the report
    sendReport(source, status, outlookDefault, error).then(function () {
      return status === "error" ? null : storeSet(reportKey(), mark);
    }).then(finish, finish);
  }, finish);
}

// Is the user's own Outlook default signature switched on? true / false / null (unknown).
// Outlook on iOS/Android doesn't support this check: there it is unknown, so the Casterly
// signature replaces the phone's own one.
function outlookDefaultEnabled() {
  return new Promise(function (resolve) {
    var item = Office.context.mailbox.item;
    if (!item.isClientSignatureEnabledAsync) return resolve(null);
    try {
      item.isClientSignatureEnabledAsync(function (r) {
        resolve(r.status === "succeeded" ? r.value === true : null);
      });
    } catch (e) {
      resolve(null);  // listed but not supported on this client
    }
  });
}

// The latest signature from Signature Studio (never from a cache).
function fetchSignature() {
  var email = currentUser().email;
  var request = fetch(SIGNATURE_API + "?email=" + encodeURIComponent(email), { cache: "no-store" }).then(function (response) {
    if (!response.ok) throw new Error("No Casterly signature for " + email + " (HTTP " + response.status + ")");
    var mode = response.headers.get("X-Casterly-Signature-Mode") || "replace";
    var disable = response.headers.get("X-Casterly-Disable-Client-Signature") === "true";
    return response.text().then(function (html) { return { html: html, mode: mode, disableClient: disable }; });
  });
  var timeout = new Promise(function (resolve, reject) {
    setTimeout(function () { reject(new Error("Signature Studio did not answer in time")); }, FETCH_TIMEOUT_MS);
  });
  return Promise.race([request, timeout]);
}

function putSignature(html) {
  return new Promise(function (resolve) {
    var body = Office.context.mailbox.item.body;
    var after = function (r) { resolve(r.status === "succeeded" ? null : r.error || new Error("Outlook did not accept the signature")); };
    if (body.setSignatureAsync) {
      // Replaces a signature already in this email (e.g. Outlook's own) - no duplicates.
      body.setSignatureAsync(html, { coercionType: Office.CoercionType.Html }, after);
    } else {
      body.setSelectedDataAsync(html, { coercionType: Office.CoercionType.Html }, after);  // older clients
    }
  });
}

// Only when an admin switched it on: turn off the user's own Outlook default signature so it
// stops appearing before the Casterly one. Best-effort; not every Outlook supports it.
function disableOwnSignature(sig, outlookDefault) {
  var item = Office.context.mailbox.item;
  if (!sig.disableClient || outlookDefault !== true || !item.disableClientSignatureAsync) return Promise.resolve();
  return new Promise(function (resolve) {
    try { item.disableClientSignatureAsync(function () { resolve(); }); } catch (e) { resolve(); }
  });
}

function notify(message) {
  try {
    Office.context.mailbox.item.notificationMessages.replaceAsync("casterly", {
      type: Office.MailboxEnums.ItemNotificationMessageType.InformationalMessage,
      message: message.substring(0, 150), icon: "Icon.16x16", persistent: false
    });
  } catch (e) { /* notifications are best-effort */ }
}

// Should the Casterly signature go in? Not when the user kept their own default ("keep" mode).
function wanted(sig, outlookDefault) {
  return !(outlookDefault === true && sig.mode !== "replace");
}

// Automatic: new email, reply or forward.
function onNewMessageComposeHandler(event) {
  var fresh = fetchSignature();  // starts now, in parallel with the local checks
  fresh.catch(function () {});
  var inserted = null;
  Promise.all([outlookDefaultEnabled(), storeGet(signatureKey())]).then(function (local) {
    var outlookDefault = local[0];
    var cached = local[1];
    var first = cached && wanted(cached, outlookDefault)
      ? putSignature(cached.html).then(function (error) { if (!error) inserted = cached.html; })
      : Promise.resolve();
    return first.then(function () {
      return fresh.then(function (sig) {
        storeSet(signatureKey(), sig);
        if (!wanted(sig, outlookDefault)) {
          // The user chose their own default signature in Outlook: respect it.
          report("auto", "kept_outlook_default", outlookDefault, null, function () { event.completed(); });
          return;
        }
        var update = sig.html === inserted ? Promise.resolve(null) : putSignature(sig.html);
        return update.then(function (error) {
          if (error) console.log("Casterly Signatures: " + describe(error));
          return disableOwnSignature(sig, outlookDefault).then(function () {
            report("auto", error ? "error" : "inserted", outlookDefault, error, function () { event.completed(); });
          });
        });
      }, function (error) {
        // Offline or server not reachable: the signature from this device (if any) stays in.
        console.log("Casterly Signatures: " + describe(error));
        report("auto", inserted ? "inserted" : "error", outlookDefault, error, function () { event.completed(); });
      });
    });
  }).catch(function (error) {
    console.log("Casterly Signatures: " + describe(error));
    event.completed();
  });
}

// Manual: the compose-window button - always inserts the latest Casterly signature.
function insertCasterlySignature(event) {
  outlookDefaultEnabled().then(function (outlookDefault) {
    fetchSignature().then(function (sig) {
      storeSet(signatureKey(), sig);
      putSignature(sig.html).then(function (error) {
        notify(error ? "Casterly signature could not be added: " + describe(error) : "Casterly signature added for " + currentUser().name + ".");
        report("button", error ? "error" : "inserted", outlookDefault, error, function () { event.completed(); });
      });
    }).catch(function (error) {
      notify("Casterly signature could not be added: " + describe(error));
      report("button", "error", outlookDefault, error, function () { event.completed(); });
    });
  });
}

Office.onReady(function () {});
Office.actions.associate("onNewMessageComposeHandler", onNewMessageComposeHandler);
Office.actions.associate("insertCasterlySignature", insertCasterlySignature);
"""

COMMANDS_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="X-UA-Compatible" content="IE=Edge" />
  <title>Casterly Signatures</title>
  <script src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"></script>
  <script src="__BASE__/outlook-addin/launchevent.js"></script>
</head>
<body style="font-family:Segoe UI,Arial,sans-serif;color:#374151;padding:16px">
  <p><strong>Casterly Signatures</strong> adds your email signature automatically when you write an email.</p>
</body>
</html>
"""


@router.get("/outlook-addin/manifest.xml")
def manifest(download: bool = False):
    headers = dict(NO_CACHE)
    if download:
        headers["Content-Disposition"] = 'attachment; filename="casterly-signatures-manifest.xml"'
    return Response(manifest_xml(_base()), media_type="application/xml", headers=headers)


@router.get("/outlook-addin/launchevent.js")
def launch_event_js():
    return Response(LAUNCH_EVENT_JS.replace("__BASE__", _base()), media_type="application/javascript", headers=NO_CACHE)


@router.get("/outlook-addin/commands.html", response_class=HTMLResponse)
def commands_html():
    return HTMLResponse(COMMANDS_HTML.replace("__BASE__", _base()), headers=NO_CACHE)


# ------------------------------------------------------------------ status (admin) --
@admin_router.get("/signatures/{employee_id}/outlook-status")
def outlook_status(employee_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    """What we actually know about this employee's Outlook - nothing is guessed."""
    employee = employee_service.get_employee(db, employee_id)
    row = db.get(OutlookAddinStatus, employee.id)
    classic = db.scalar(
        select(AuditLog.created_at)
        .where(AuditLog.action == AuditAction.SIGNATURE_INSTALLED.value, AuditLog.entity_id == str(employee.id))
        .order_by(AuditLog.created_at.desc())
        .limit(1)
    )
    return {"success": True, "data": {
        "addin": None if row is None else {
            "last_seen_at": row.last_seen_at,
            "last_source": row.last_source,
            "last_status": row.last_status,
            "last_detail": row.last_detail,
            "host": row.host,
            "outlook_display_name": row.outlook_display_name,
            "outlook_email": employee.email,
            "outlook_default_enabled": row.outlook_default_enabled,
            "last_inserted_at": row.last_inserted_at,
        },
        "classic_installed_at": classic,
        "replace_outlook_signature": settings_service.get_app_settings(db).addin_replace_outlook_signature,
        # Office.js has no API to create saved signatures or change Outlook's default signature.
        "addin_can_set_default": False,
    }}


# ------------------------------------------------------------------ coverage (admin) --
STALE_AFTER_DAYS = 7
PLATFORM_LABELS = {
    "OfficeOnline": "Outlook on the web / new Outlook",
    "PC": "Classic Outlook (Windows)",
    "Mac": "Outlook for Mac",
    "iOS": "Outlook for iPhone",
    "Android": "Outlook for Android",
    "Universal": "Outlook (Windows)",
}


def platform_label(host: str | None) -> str | None:
    if not host:
        return None
    platform = host.split(" ", 1)[0]
    return PLATFORM_LABELS.get(platform, platform)


def coverage_status(row: OutlookAddinStatus | None, now) -> str:
    """working | not_recent | kept_own | error | not_set_up - only from what the add-in reported."""
    if row is None:
        return "not_set_up"
    if row.last_status == "error":
        return "error"
    if row.last_status == "kept_outlook_default":
        return "kept_own"
    last = row.last_inserted_at or row.last_seen_at
    if last is None or (now - last).days >= STALE_AFTER_DAYS:
        return "not_recent"
    return "working"


@admin_router.get("/outlook/coverage")
def outlook_coverage(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    """Which active employees get the automatic signature, from the add-in's own reports."""
    now = utcnow()
    employees = db.scalars(select(Employee).where(Employee.is_active.is_(True)).order_by(Employee.first_name, Employee.last_name)).all()
    rows = {r.employee_id: r for r in db.scalars(select(OutlookAddinStatus)).all()}
    classic = dict(db.execute(
        select(AuditLog.entity_id, func.max(AuditLog.created_at))
        .where(AuditLog.action == AuditAction.SIGNATURE_INSTALLED.value)
        .group_by(AuditLog.entity_id)
    ).all())
    items, counts = [], {"working": 0, "not_recent": 0, "kept_own": 0, "error": 0, "not_set_up": 0}
    for employee in employees:
        row = rows.get(employee.id)
        status = coverage_status(row, now)
        counts[status] += 1
        items.append({
            "employee_id": employee.id,
            "full_name": employee.full_name,
            "email": employee.email,
            "designation": employee.designation,
            "department": employee.department,
            "status": status,
            "outlook": platform_label(row.host if row else None),
            "last_inserted_at": row.last_inserted_at if row else None,
            "last_seen_at": row.last_seen_at if row else None,
            "last_detail": row.last_detail if row else None,
            "classic_installed_at": classic.get(str(employee.id)),
        })
    app_settings = settings_service.get_app_settings(db)
    return {"success": True, "data": {
        "items": items,
        "counts": counts,
        "total": len(items),
        "stale_after_days": STALE_AFTER_DAYS,
        "deployed_for_everyone": app_settings.addin_deployed_for_everyone,
        "disable_outlook_signature": app_settings.addin_disable_outlook_signature,
    }}
