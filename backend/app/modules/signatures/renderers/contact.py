"""Contact icons layout (the Casterly standard): [photo] | name, designation, company, then one
icon line each for phone, mobile, email, website and address; banner below at the same width.

Each icon is a small PNG served by Signature Studio (/static/brand/contact/), so it looks the same
in every mail app. Its alt text is the matching emoji, so a mail app that blocks images still
shows a phone / envelope / link / pin instead of an empty box.

Built like the Classic layout for classic Outlook (Word): fixed pixel widths, spacer cells
instead of padding, exact line heights and image cells that set their own line height.
"""
from app.modules.signatures.renderers.banner import BANNER_WIDTH, render_banner_html
from app.modules.signatures.renderers.context import SignatureContext
from app.modules.signatures.renderers.html_utils import EXACT, TABLE_ATTRS, display_url, e, image_cell, link, tel_href

MUTED = "#6B7280"
TEXT = "#374151"
PHOTO = 120  # about the height of the text block next to it
PHOTO_GAP = 14
ICON = 14  # shown size; the PNG is 32px so it stays sharp on high-DPI screens
ICON_COLUMN = 20  # icon plus the gap before the value
LINE = 16  # height of one contact line
BANNER_GAP = 8
WHITE = "background-color:#ffffff;"
ICON_PATH = "/static/brand/contact/{name}.png"
ICON_ALT = {"phone": "\U0001F4DE", "email": "\U0001F4E7", "web": "\U0001F517", "address": "\U0001F4CD"}
# The address may wrap to two lines; anything longer is shortened (Outlook ignores max-height).
ADDRESS_CHAR_PX = 4.7  # ~ px per character at 10px Arial


def icon_url(base: str, name: str) -> str:
    return f"{base.rstrip('/')}{ICON_PATH.format(name=name)}"


def _line(content: str, *, size: int = 11, height: int = 15, top: int = 0, extra: str = "") -> str:
    return (
        f'<tr><td style="padding:{top}px 0 0 0;font-size:{size}px;line-height:{height}px;{EXACT}{extra}">'
        f"{content}</td></tr>"
    )


def _icon_row(base: str, name: str, value: str, *, size: int = 11, color: str = TEXT) -> str:
    img = (
        f'<img src="{e(icon_url(base, name))}" alt="{ICON_ALT[name]}" width="{ICON}" height="{ICON}" '
        f'style="display:block;width:{ICON}px;height:{ICON}px;border:0;outline:none;" />'
    )
    return (
        f'<tr><td valign="top" width="{ICON_COLUMN}" style="padding:1px 0 0 0;width:{ICON_COLUMN}px;'
        f'{image_cell(ICON)}">{img}</td>'
        f'<td valign="top" style="padding:0;font-size:{size}px;line-height:{LINE}px;{EXACT}color:{color};">'
        f"{value}</td></tr>"
    )


def _fit(text: str, max_chars: int) -> str:
    if len(text) <= max_chars:
        return text
    cut = text[: max_chars - 1].rsplit(" ", 1)[0].rstrip(" ,;-")
    return cut + "…"


def _spacer(width: int) -> str:
    return (
        f'<td width="{width}" style="padding:0;width:{width}px;font-size:1px;line-height:1px;{EXACT}{WHITE}">'
        "&nbsp;</td>"
    )


def render(ctx: SignatureContext) -> str:
    emp, s = ctx.employee, ctx.style
    base = ctx.asset_base_url
    show_photo = bool(s.show_photo and emp.photo_src)
    link_style = f"color:{TEXT};text-decoration:none;"
    details_width = BANNER_WIDTH - ((PHOTO + PHOTO_GAP) if show_photo else 0)

    rows: list[str] = [
        _line(e(emp.name), size=16, height=20, extra=f"font-weight:bold;color:{s.primary_color};"),
        _line(e(emp.designation), size=12, height=16, extra=f"font-weight:bold;color:{s.accent_color};"),
    ]
    if emp.company:
        rows.append(_line(e(emp.company), size=12, height=16, extra=f"color:{MUTED};"))

    contacts = []
    for number in (emp.phone, emp.mobile):
        if number:
            contacts.append(_icon_row(base, "phone", link(tel_href(number), number, link_style)))
    if emp.email:
        contacts.append(_icon_row(base, "email", link(f"mailto:{emp.email}", emp.email, link_style)))
    if emp.website:
        contacts.append(_icon_row(base, "web", link(emp.website, display_url(emp.website), link_style)))
    if emp.address:
        chars = int(2 * (details_width - ICON_COLUMN) / ADDRESS_CHAR_PX)
        contacts.append(_icon_row(base, "address", e(_fit(emp.address, chars)), size=10, color=MUTED))
    if contacts:
        rows.append(
            f'<tr><td style="padding:6px 0 0 0;"><table {TABLE_ATTRS} style="border-collapse:collapse;">'
            f'{"".join(contacts)}</table></td></tr>'
        )

    if s.show_social and emp.socials:
        sep = '<span style="color:#D1D5DB;">&nbsp;|&nbsp;</span>'
        links = sep.join(
            link(url, label, f"color:{s.accent_color};text-decoration:none;font-weight:bold;")
            for label, url in emp.socials
        )
        rows.append(_line(links, top=4))

    details = f'<table {TABLE_ATTRS} style="border-collapse:collapse;">{"".join(rows)}</table>'

    cells: list[str] = []
    if show_photo:
        cells.append(
            f'<td valign="top" width="{PHOTO}" height="{PHOTO}" '
            f'style="padding:0;width:{PHOTO}px;{image_cell(PHOTO)}{WHITE}">'
            f'<img src="{e(emp.photo_src)}" alt="{e(emp.name)}" width="{PHOTO}" height="{PHOTO}" '
            f'style="display:block;width:{PHOTO}px;height:{PHOTO}px;border:0;outline:none;" />'
            "</td>"
        )
        cells.append(_spacer(PHOTO_GAP))
    cells.append(
        f'<td valign="top" width="{details_width}" style="padding:0;width:{details_width}px;{WHITE}">{details}</td>'
    )
    colspan = len(cells)

    body = [f"<tr>{''.join(cells)}</tr>"]
    if ctx.banner:
        body.append(
            f'<tr><td colspan="{colspan}" height="{BANNER_GAP}" style="padding:0;height:{BANNER_GAP}px;'
            f'font-size:1px;line-height:{BANNER_GAP}px;{EXACT}{WHITE}">&nbsp;</td></tr>'
        )
        body.append(f'<tr><td colspan="{colspan}" style="padding:0;">{render_banner_html(ctx.banner)}</td></tr>')
    if ctx.disclaimer:
        body.append(
            f'<tr><td colspan="{colspan}" style="padding:6px 0 0 0;font-size:9px;line-height:12px;{EXACT}'
            f'color:#9CA3AF;{WHITE}">{e(ctx.disclaimer)}</td></tr>'
        )

    return (
        f'<table {TABLE_ATTRS} width="{BANNER_WIDTH}" style="border-collapse:collapse;width:{BANNER_WIDTH}px;'
        f'max-width:100%;font-family:{s.font_family};color:{TEXT};">{"".join(body)}</table>'
    )
