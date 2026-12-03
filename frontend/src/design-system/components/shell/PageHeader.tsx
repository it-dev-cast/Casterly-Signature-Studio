import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { HUES, type HueName } from "@/design-system/components/shell/hues";

// UX Review Board finding ("Visual Hierarchy"): 13 colors existed here but
// were being assigned per-screen with no rule -- e.g. Suppliers and
// Purchase Orders both got "amber" while Companies and Employees (both
// Master Data) got two different colors, so a color carried no information
// beyond decoration. Every screen's `iconColor` is now assigned by its
// NAV_SECTIONS grouping instead of arbitrarily per page: Operations screens
// (Purchase Orders, Goods Receipts, Asset Workflow, Work Orders,
// Certificates, Inventory Locations) are all "blue"; Master Data screens
// (Assets, Companies, Employees, Suppliers, Manufacturers, Models) are all
// "indigo"; Platform screens (Copilot, Users, Audit Log) are all "purple".
// Dashboard (Overview) has no PageHeader icon -- it's already teal
// (the app's one primary color) throughout its own hero banner. A user can
// now tell a screen's place in the business just from its icon's color,
// consistent with the same grouping the sidebar already uses.
export const ICON_BADGE_COLORS = {
  brand: "bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300",
  indigo: "bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300",
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300",
  orange: "bg-orange-50 text-orange-600 dark:bg-orange-900/30 dark:text-orange-300",
  green: "bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-300",
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300",
  // Re-identity pass (2026-07-26): "teal" was repointed to the app's
  // primary token during an earlier rebrand, back when primary itself was
  // teal -- now that Primary is Royal Blue, that alias would sit visually
  // on top of the "blue" key below (both used heavily and often in the
  // same Reports/Operations sections -- e.g. AssetRegisterReportPage=blue
  // next to SalesByProductReportPage=teal), collapsing two of this map's
  // 13 deliberately-distinct categorical hues into one. Decoupled back to
  // a genuine literal teal so every existing `iconColor="teal"` call site
  // (every Reports screen, Sales/Invoicing/Warranty list pages) keeps its
  // own distinct identity again -- key name kept, only fixed at this one
  // map, zero call-site changes. "red" stays repointed to Ruby
  // (--color-ruby-*, now a clean red) to match Button/Badge's destructive
  // tone.
  teal: "bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-300",
  cyan: "bg-cyan-50 text-cyan-600 dark:bg-cyan-900/30 dark:text-cyan-300",
  purple: "bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-300",
  red: "bg-ruby-50 text-ruby-600 dark:bg-ruby-900/30 dark:text-ruby-300",
  slate: "bg-slate-100 text-slate-600 dark:bg-gray-800 dark:text-gray-300",
  accent: "bg-accent-100 text-accent-800 dark:bg-accent-900/30 dark:text-accent-300",
} as const;

export type IconBadgeColor = keyof typeof ICON_BADGE_COLORS;

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  icon?: ComponentType<{ className?: string }>;
  iconColor?: IconBadgeColor;
  /** Solid coloured tile, same colour as the screen's menu icon (hues.ts). Wins over iconColor. */
  hue?: HueName;
  // Optional inline quick-facts row (e.g. a record count, a last-synced
  // time) rendered under the title -- additive only, every existing call
  // site omits it and renders exactly as before.
  meta?: ReactNode;
}

// Renew Design Language, structural redesign (decision 2026-07-19c):
// the header previously had no visual boundary of its own -- it sat
// directly above the content Card with only the page's own `space-y-6`
// gap between them, so "header zone" and "content zone" blended into one
// undifferentiated stack. A hairline bottom border + its own bottom
// padding gives every one of the 15 screens that render this component an
// immediate, consistent sense of "here's the page's identity, here's its
// content" -- the single highest-leverage structural change available,
// since it propagates to every consuming screen without a single per-page
// edit. Title/icon treatment is also bumped up a step (text-xl -> 2xl,
// larger icon badge) to read as a flagship page identity rather than a
// form-field-sized label -- still a drop-in replacement, no props removed.
export function PageHeader({ title, description, actions, icon: Icon, iconColor = "brand", hue, meta }: PageHeaderProps) {
  return (
    // IMS-style register (2026-11-16): compact title row -- small icon tile,
    // 18px semibold title, one-line caption -- with no divider line.
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", hue ? HUES[hue].active : ICON_BADGE_COLORS[iconColor])}>
            <Icon className="h-[18px] w-[18px]" />
          </div>
        )}
        <div className="min-w-0">
          {/* Visual Identity Guide Sec. 4: the app's one flat `tracking-tight`
              is replaced by the real `.text-headline` token (24px/700/-2%
              tracking) so every page title uses the governed type scale
              instead of an ad hoc size+weight+tracking combination. */}
          <h1 className="truncate text-lg font-semibold leading-7 text-slate-900 dark:text-gray-100">{title}</h1>
          {description && <p className="text-xs text-slate-500 dark:text-gray-400">{description}</p>}
          {meta && <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400 dark:text-gray-500">{meta}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
