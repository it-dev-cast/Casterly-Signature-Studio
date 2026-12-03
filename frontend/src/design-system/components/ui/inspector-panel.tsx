import type { ComponentType, ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface InspectorPanelProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ComponentType<{ className?: string }>;
  children: ReactNode;
  actions?: ReactNode;
}

// "10/10" premium pass -- Master-Detail / Inspector pattern (design brief:
// "Should it have Inspector Panel? Should it be Master Detail?"). This is
// deliberately NOT a Dialog or a Sheet: both of those are overlays that dim
// and block the rest of the screen, which is exactly wrong for "look at
// this record's detail while keeping the list I was scanning visible and
// interactive." A caller renders this as a flex sibling of its list (see
// AssetsPage), so the list never loses scroll position, selection state,
// or visibility when a row is opened -- the two live side by side, the way
// Mail, Linear, and Superhuman all do it, instead of a click-away-and-
// lose-your-place modal round-trip.
//
// Glass surface + float shadow (not the flat `Card` used everywhere else)
// is intentional: this panel is meant to read as "hovering above the
// canvas," reserved for exactly this one pattern rather than applied
// everywhere, which is what keeps it feeling premium instead of gimmicky.
export function InspectorPanel({ open, onClose, title, subtitle, icon: Icon, children, actions }: InspectorPanelProps) {
  return (
    <aside
      aria-hidden={!open}
      // Release verification (2026-07-31): `aria-hidden` alone hid the
      // collapsed panel from assistive technology but left everything
      // inside it in the tab order -- the panel collapses to `w-0` with
      // `opacity-0`, never `display:none`, so its "Close panel" button
      // (plus whatever the caller passes in `actions`) stayed keyboard-
      // focusable while invisible. Confirmed live on /assets and
      // /refurbishment/work-orders: one tabbable, zero-width control each.
      // That is the axe `aria-hidden-focus` violation, and in plain use a
      // keyboard user tabs into nothing. `inert` (React 19 supports it as
      // a real boolean prop) removes the subtree from the tab order and
      // from hit-testing while collapsed. `aria-hidden` is kept alongside
      // it so the exposed semantics are unchanged on any browser that
      // does not yet implement `inert`.
      inert={!open}
      className={cn(
        // Enterprise Design System pass (decision 2026-07-20a): was
        // duration-300, past the 250ms ceiling -- tightened to 200ms.
        "shrink-0 overflow-hidden transition-[width,opacity] duration-200 ease-[var(--ease-premium)]",
        open ? "w-full opacity-100 lg:w-[400px]" : "w-0 opacity-0"
      )}
    >
      <div className="sticky top-6 w-full lg:w-[400px]">
        <div className="glass-surface flex max-h-[calc(100vh-96px)] flex-col rounded-2xl shadow-[var(--shadow-float)]">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 p-5 dark:border-gray-800/60">
            <div className="flex min-w-0 items-center gap-3">
              {Icon && (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500/15 to-indigo-500/10 text-primary-600 dark:text-primary-300">
                  <Icon className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-slate-900 dark:text-gray-100">{title}</p>
                {subtitle && <p className="truncate text-xs text-slate-400 dark:text-gray-500">{subtitle}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="shrink-0 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-gray-800 dark:hover:text-gray-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>

          {actions && (
            <div className="flex justify-end gap-2 border-t border-slate-200/70 p-4 dark:border-gray-800/60">{actions}</div>
          )}
        </div>
      </div>
    </aside>
  );
}

// Read-only key/value row, the Inspector panel's primary content unit --
// deliberately plainer than a full form field since most of what a user
// wants from a detail view is fast scanning, not editing (editing still
// happens through the existing form modal via the panel's own `actions`
// slot, e.g. an "Edit" button).
export function InspectorField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 text-sm last:border-b-0 dark:border-gray-800/70">
      <dt className="shrink-0 text-slate-400 dark:text-gray-500">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium text-slate-900 dark:text-gray-100">{value}</dd>
    </div>
  );
}
