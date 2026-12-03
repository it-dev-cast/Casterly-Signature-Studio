"""Classic layout: [photo] | name, designation, org, P/E/W lines | 50x50 logo top-right; banner below,
then the address (at most two lines) under the banner, or under the contact lines when there is no banner.

Kept compact so a pasted signature takes little room in the email: small type, tight
line heights (enforced in Outlook with mso-line-height-rule) and one short line per contact.
Everything is nested tables with inline styles, so Outlook, Gmail and Microsoft 365 agree.

Classic Outlook for Windows renders with Word, so: every column has a fixed pixel width (it
ignores max-width and lets a 100% cell squeeze its neighbours), gaps are spacer cells rather
than padding (it may count padding inside the width), and image cells set their own line
height (an inherited "exactly 15px" line clips a 64px photo to a 15px strip; see image_cell).
"""
from app.modules.signatures.renderers.banner import BANNER_WIDTH, render_banner_html
from app.modules.signatures.renderers.context import SignatureContext
from app.modules.signatures.renderers.html_utils import EXACT, TABLE_ATTRS, display_url, e, image_cell, link, logo_img, tel_href

MUTED = "#6B7280"
TEXT = "#374151"
PHOTO = 64
PHOTO_GAP = 14  # between the photo and the details
LOGO_BOX = 50  # the logo is fitted into a 50x50 slot at the top-right of the details
LOGO_GAP = 12  # between the details and the logo
BANNER_GAP = 8  # between the signature block and the banner
WHITE = "background-color:#ffffff;"  # behind the signature block only, never around the banner
LABEL = 16  # width of the P / M / E / W label column, so the values line up
SEP = '<span style="color:#D1D5DB;">&nbsp;|&nbsp;</span>'
# The address: dark 11px text with no label. A long one wraps to a second line: at 11px Arial
# the preset office addresses are 537px and 579px, so they take two lines of the 480px banner
# width and are never shortened.
ADDRESS_SIZE = 11
ADDRESS_LINE = 15
ADDRESS_GAP = 4  # between the banner (or the contact lines) and the address
# Anything longer than two lines (a long custom "Other" address in Nexus Core) is shortened with
# "…": Outlook ignores max-height/overflow. ~5.1px per character at 11px Arial.
ADDRESS_CHAR_PX = 5.1


def _line(content: str, *, size: int = 11, height: int = 15, top: int = 0, extra: str = "") -> str:
    return (
        f'<tr><td style="padding:{top}px 0 0 0;font-size:{size}px;line-height:{height}px;{EXACT}{extra}">'
        f"{content}</td></tr>"
    )


def _contact(label: str, value: str, primary: str, *, size: int = 11, height: int = 15, color: str = TEXT) -> str:
    return (
        f'<tr><td valign="top" width="{LABEL}" style="padding:0;width:{LABEL}px;font-size:{size}px;'
        f'line-height:{height}px;{EXACT}font-weight:bold;color:{primary};">{label}&nbsp;</td>'
        f'<td valign="top" style="padding:0;font-size:{size}px;line-height:{height}px;{EXACT}color:{color};">'
        f"{value}</td></tr>"
    )


def _spacer(width: int) -> str:
    return (
        f'<td width="{width}" style="padding:0;width:{width}px;font-size:1px;line-height:1px;{EXACT}{WHITE}">'
        "&nbsp;</td>"
    )


def _fit(text: str, max_chars: int) -> str:
    """Shorten at a word boundary so the text stays within max_chars."""
    if len(text) <= max_chars:
        return text
    cut = text[: max_chars - 1].rsplit(" ", 1)[0].rstrip(" ,;-")
    return cut + "…"


def _address(address: str, width: int) -> str:
    """The address text, kept within two lines of a `width` px column."""
    return e(_fit(address, int(2 * width / ADDRESS_CHAR_PX)))


def render(ctx: SignatureContext) -> str:
    emp, s = ctx.employee, ctx.style
    show_photo = bool(s.show_photo and emp.photo_src)
    link_style = f"color:{TEXT};text-decoration:none;"
    address_style = f"font-size:{ADDRESS_SIZE}px;line-height:{ADDRESS_LINE}px;{EXACT}color:{TEXT};"

    rows: list[str] = [
        _line(e(emp.name), size=16, height=20, extra=f"font-weight:bold;color:{s.primary_color};"),
        _line(e(emp.designation), size=12, height=16, extra=f"font-weight:bold;color:{s.accent_color};"),
    ]
    org = SEP.join(e(x) for x in (emp.department, emp.company) if x)
    if org:
        rows.append(_line(org, extra=f"color:{MUTED};"))

    contacts = []
    if emp.phone:
        contacts.append(_contact("P", link(tel_href(emp.phone), emp.phone, link_style), s.primary_color))
    if emp.mobile:
        contacts.append(_contact("M", link(tel_href(emp.mobile), emp.mobile, link_style), s.primary_color))
    if emp.email:
        contacts.append(_contact("E", link(f"mailto:{emp.email}", emp.email, link_style), s.primary_color))
    if emp.website:
        contacts.append(_contact("W", link(emp.website, display_url(emp.website), link_style), s.primary_color))
    if contacts:
        rows.append(
            f'<tr><td style="padding:6px 0 0 0;"><table {TABLE_ATTRS} style="border-collapse:collapse;">'
            f'{"".join(contacts)}</table></td></tr>'
        )
    if emp.address and not ctx.banner:
        # No banner to sit under: the address follows the contact lines, in the details column.
        column = BANNER_WIDTH - ((PHOTO + PHOTO_GAP) if show_photo else 0) - (LOGO_BOX + LOGO_GAP if ctx.logo else 0)
        rows.append(_line(_address(emp.address, column), size=ADDRESS_SIZE, height=ADDRESS_LINE,
                          top=ADDRESS_GAP, extra=f"color:{TEXT};"))

    if s.show_social and emp.socials:
        links = SEP.join(
            link(url, label, f"color:{s.accent_color};text-decoration:none;font-weight:bold;")
            for label, url in emp.socials
        )
        rows.append(_line(links, top=4))

    details = f'<table {TABLE_ATTRS} style="border-collapse:collapse;">{"".join(rows)}</table>'

    cells: list[str] = []
    if show_photo:
        # A square PNG from the server (signature_photo): the whole photo, fitted and sized.
        cells.append(
            f'<td valign="top" width="{PHOTO}" height="{PHOTO}" '
            f'style="padding:0;width:{PHOTO}px;{image_cell(PHOTO)}{WHITE}">'
            f'<img src="{e(emp.photo_src)}" alt="{e(emp.name)}" width="{PHOTO}" height="{PHOTO}" '
            f'style="display:block;width:{PHOTO}px;height:{PHOTO}px;border:0;outline:none;" />'
            "</td>"
        )
        cells.append(_spacer(PHOTO_GAP))
    if ctx.logo:
        # The details column takes exactly what is left of the banner width, so the logo sits in
        # the top-right corner, in line with the banner's right edge.
        details_width = BANNER_WIDTH - LOGO_GAP - LOGO_BOX - ((PHOTO + PHOTO_GAP) if show_photo else 0)
        cells.append(
            f'<td valign="top" width="{details_width}" style="padding:0;width:{details_width}px;{WHITE}">{details}</td>'
        )
        cells.append(_spacer(LOGO_GAP))
        # A fixed 50x50 box (its own table, so no client can squeeze it); the logo is fitted
        # inside it with its aspect ratio kept and pinned to the top-right corner.
        cells.append(
            f'<td valign="top" align="right" width="{LOGO_BOX}" style="padding:0;width:{LOGO_BOX}px;{WHITE}">'
            f'<table {TABLE_ATTRS} width="{LOGO_BOX}" style="border-collapse:collapse;width:{LOGO_BOX}px;">'
            f'<tr><td valign="top" align="right" width="{LOGO_BOX}" height="{LOGO_BOX}" '
            f'style="padding:0;width:{LOGO_BOX}px;{image_cell(LOGO_BOX)}">'
            f"{logo_img(ctx.logo)}</td></tr></table></td>"
        )
    else:
        cells.append(f'<td valign="top" style="padding:0 12px 0 0;{WHITE}">{details}</td>')
    colspan = len(cells)

    body = [f"<tr>{''.join(cells)}</tr>"]
    if ctx.banner:
        # Its own row with no padding or background, so its left edge lines up with the photo and
        # it is exactly as wide as the signature; the gap above is a separate spacer row.
        body.append(
            f'<tr><td colspan="{colspan}" height="{BANNER_GAP}" style="padding:0;height:{BANNER_GAP}px;'
            f'font-size:1px;line-height:{BANNER_GAP}px;{EXACT}{WHITE}">&nbsp;</td></tr>'
        )
        body.append(f'<tr><td colspan="{colspan}" style="padding:0;">{render_banner_html(ctx.banner)}</td></tr>')
        if emp.address:
            # Under the banner, left edge in line with it (no padding); the gap is a spacer row,
            # as Word may count padding inside a fixed height.
            body.append(
                f'<tr><td colspan="{colspan}" height="{ADDRESS_GAP}" style="padding:0;height:{ADDRESS_GAP}px;'
                f'font-size:1px;line-height:{ADDRESS_GAP}px;{EXACT}{WHITE}">&nbsp;</td></tr>'
            )
            body.append(
                f'<tr><td colspan="{colspan}" style="padding:0;{address_style}{WHITE}">'
                f"{_address(emp.address, BANNER_WIDTH)}</td></tr>"
            )
    if ctx.disclaimer:
        body.append(
            f'<tr><td colspan="{colspan}" style="padding:6px 0 0 0;font-size:9px;line-height:12px;{EXACT}'
            f'color:#9CA3AF;{WHITE}">{e(ctx.disclaimer)}</td></tr>'
        )

    # No font-size/line-height here: Word would pass an exact line height down to the image cells.
    # Every text cell sets its own. max-width:100% lets web and mobile clients shrink the table.
    # With a logo or a banner the signature is banner-wide, so the banner matches the block.
    banner_wide = bool(ctx.logo or ctx.banner)
    width = f' width="{BANNER_WIDTH}"' if banner_wide else ""
    width_css = f"width:{BANNER_WIDTH}px;max-width:100%;" if banner_wide else ""
    return (
        f'<table {TABLE_ATTRS}{width} style="border-collapse:collapse;{width_css}font-family:{s.font_family};'
        f'color:{TEXT};">{"".join(body)}</table>'
    )
