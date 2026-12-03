import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Calibration re-theme (decision 2026-07-24): "grading stamp" treatment --
// a bordered, uppercase, letter-spaced chip evoking a real ink certification
// stamp (the actual physical act every graded/certified asset goes
// through), replacing the plain soft-tint pill every generic admin
// template uses. Each tone now carries its own border color, not just a
// tint background.
// Casterly visual-language pass (2026-07-31): shape stepped from the
// Calibration-era squared "stamp" (rounded, 4px) to the brief's literal
// "Badges: Fully rounded" pill token -- semantic tone/border colors below
// are unchanged, only the corner radius.
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide border",
  {
    variants: {
      variant: {
        default: "border-primary-300 bg-primary-50 text-primary-700 dark:border-primary-500/40 dark:bg-primary-500/15 dark:text-primary-300",
        slate: "border-slate-300 bg-slate-100 text-slate-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300",
        success: "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300",
        warning: "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300",
        destructive: "border-ruby-300 bg-ruby-50 text-ruby-700 dark:border-ruby-500/40 dark:bg-ruby-500/15 dark:text-ruby-300",
        // Enterprise Design System pass (decision 2026-07-20a): Info was
        // missing as a badge tone entirely -- Button already has one
        // (blue, see button.tsx), Badge did not, so "in stock"/"data
        // wiped"-type states below had no correct tone to use and fell
        // back to slate.
        info: "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300",
        outline: "border-slate-300 text-slate-600 dark:border-gray-700 dark:text-gray-300",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

// Design-system replacement for the legacy components/ui/Badge.tsx's
// `StatusBadge`/`RoleBadge`/`toLabel` -- one color map covers every status
// string that appears anywhere on the platform (Goods Receipt, Work Order,
// Purchase Order, Inventory Location, Asset, Employee/Supplier/User's own
// status columns); unrecognized values fall back to a neutral slate pill.
// `toLabel` (snake_case -> Title Case) is now canonically defined here --
// the legacy components/ui/Badge.tsx has been retired (decision
// 2026-07-18d, final cleanup pass) now that nothing references it.
export function toLabel(status: string) {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Calibration re-theme (decision 2026-07-24): each tone now carries a
// border color too, matching badgeVariants' own stamp treatment above.
const _SLATE = "border-slate-300 bg-slate-100 text-slate-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300";
const _AMBER = "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300";
const _EMERALD = "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300";
// Renew 2026 rebrand (decision 2026-07-23): was plain red, now Ruby --
// every status chip that previously read "red" (QC failed, scrapped,
// cancelled, ...) now matches the platform's Ruby danger hue.
const _RED = "border-ruby-300 bg-ruby-50 text-ruby-700 dark:border-ruby-500/40 dark:bg-ruby-500/15 dark:text-ruby-300";
const _BLUE = "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300";

const STATUS_BADGE_COLORS: Record<string, string> = {
  draft: _SLATE,
  created: _SLATE,
  received: _SLATE,
  pending: _SLATE,
  submitted: _AMBER,
  inspected: _AMBER,
  assigned: _AMBER,
  in_progress: _AMBER,
  qc: _AMBER,
  reorganised: _AMBER,
  active: _EMERALD,
  approved: _EMERALD,
  registered: _EMERALD,
  closed: _EMERALD,
  partially_received: _AMBER,
  completed: _EMERALD,
  rejected: _RED,
  retired: _RED,
  skipped: _RED,
  inactive: _RED,

  // Enterprise Design System pass (decision 2026-07-20a, "Status
  // Indicators" gap): every value below is a *real* enum this platform
  // actually uses (ASSET_STATUSES/WORK_ORDER_STATUSES/
  // GOODS_RECEIPT_STATUSES/PURCHASE_ORDER_STATUSES -- see the frontend's
  // own types/foundation.ts, refurbishment.ts, procurement.ts). None of
  // them matched a key above, so every Asset/Work Order/Purchase Order
  // status chip on the platform was silently rendering as the same flat
  // grey fallback regardless of severity -- a QC failure and a healthy
  // in-stock unit looked identical. Colors are not invented here; they're
  // copied 1:1 from DashboardPage.tsx's own STATUS_HEX map (the donut
  // chart) and ATTENTION_STATUSES tone list, so a status reads the same
  // color on a badge as it does on the Dashboard's own chart -- "One
  // Platform," not a second, drifting color decision.
  triaged: _AMBER,
  data_wipe_pending: _AMBER,
  data_wipe_failed: _RED,
  data_wiped: _BLUE,
  awaiting_parts: _AMBER,
  in_repair: _AMBER,
  in_refurbishment: _AMBER,
  qc_pending: _AMBER,
  qc_failed: _RED,
  certified: _EMERALD,
  packed: _EMERALD,
  in_stock: _BLUE,
  // Phase 4 (Dispatch & Sales), decision 2026-07-20g.
  dispatched: _EMERALD,
  scrapped: _RED,
  cancelled: _RED,
  open: _SLATE,
  // Parts Request & Issue workflow (2026-07-30) -- PARTS_REQUEST_STATUSES'
  // two states that no existing key already covered. `draft`/`submitted`/
  // `approved`/`rejected`/`cancelled` reuse the entries above verbatim, so
  // a parts request reads the same colors as every other approvable
  // document on the platform.
  partially_issued: _AMBER,
  issued: _EMERALD,

  // Nexus Core statuses and roles
  onboarded: _SLATE,
  on_leave: _AMBER,
  exited: _RED,
  suspended: _RED,
  disposed: _RED,
  internal: _BLUE,
  external: _SLATE,
  admin: _BLUE,
  operator: _EMERALD,
  read_only: _SLATE,
  // Go-live: customers, communications and webhooks.
  on_hold: _RED,
  queued: _SLATE,
  sent: _BLUE,
  delivered: _EMERALD,
  read: _EMERALD,
  failed: _RED,
  success: _EMERALD,
  retrying: _AMBER,
  locked: _RED,
  revoked: _RED,
  expired: _SLATE,
  create: _EMERALD,
  update: _BLUE,
  delete: _RED,
  deactivate: _RED,
  reactivate: _EMERALD,
  status_transition: _AMBER,
  login_success: _EMERALD,
  login_failure: _RED,
  access_denied: _RED,
  tag_added: _BLUE,
  tag_removed: _AMBER,
  attachment_added: _BLUE,
  link_user: _BLUE,
  role_change: _AMBER,
  password_change: _AMBER,
  rating_recalculated: _BLUE,
  refresh_reuse_detected: _RED,
};
const STATUS_FALLBACK = _SLATE;

export function StatusBadge({ status }: { status: string }) {
  const classes = STATUS_BADGE_COLORS[status] ?? STATUS_FALLBACK;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide", classes)}>
      {toLabel(status)}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  return <StatusBadge status={role} />;
}
