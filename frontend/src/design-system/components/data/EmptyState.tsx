import type { ComponentType, ReactNode } from "react";
import { AlertTriangle, Inbox, Lock, SearchX, Sparkles, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/design-system/components/ui/button";

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  icon?: ComponentType<{ className?: string }>;
}

// Enterprise Design System pass (decision 2026-07-20a, "Empty States"
// standard): the brief calls for one unified style across six specific
// situations (No Data, Search Results, Permission Denied, Offline, Error,
// Coming Soon) rather than every screen picking its own icon/tone by hand.
// `variant` is strictly opt-in -- when omitted (every existing call site
// today), rendering is byte-identical to before: `icon` defaults to Inbox,
// `title` renders only if explicitly passed. A preset only takes effect
// once a screen actually asks for one.
export type EmptyStateVariant = "no-data" | "search" | "permission-denied" | "offline" | "error" | "coming-soon";

const VARIANT_PRESETS: Record<EmptyStateVariant, { icon: ComponentType<{ className?: string }>; title: string; iconClasses: string }> = {
  "no-data": { icon: Inbox, title: "Nothing here yet", iconClasses: "text-slate-300 dark:text-gray-600" },
  search: { icon: SearchX, title: "No results found", iconClasses: "text-slate-300 dark:text-gray-600" },
  "permission-denied": { icon: Lock, title: "You don't have access", iconClasses: "text-amber-400 dark:text-amber-500/70" },
  offline: { icon: WifiOff, title: "You're offline", iconClasses: "text-slate-300 dark:text-gray-600" },
  error: { icon: AlertTriangle, title: "Something went wrong", iconClasses: "text-ruby-400 dark:text-ruby-500/70" },
  "coming-soon": { icon: Sparkles, title: "Coming soon", iconClasses: "text-primary-400 dark:text-primary-500/70" },
};

interface EmptyStateProps {
  variant?: EmptyStateVariant;
  icon?: ComponentType<{ className?: string }>;
  title?: string;
  description: ReactNode;
  action?: EmptyStateAction;
  className?: string;
}

// UX audit finding (Design Review, "Empty States" -- 6/10 platform-wide):
// every empty state on the platform was icon + description only -- correct
// as far as it went, but it left a user who hit an empty list with nothing
// to do except look back up at the page header for the create action.
// This is the shared, reusable replacement: an optional `action` renders a
// real button directly inside the empty state itself, turning a dead end
// into the obvious next step. `action` is optional and `title` is optional
// -- every existing caller that only ever had a description string still
// works unchanged.
export function EmptyState({ variant, icon, title, description, action, className }: EmptyStateProps) {
  const preset = variant ? VARIANT_PRESETS[variant] : undefined;
  const Icon = icon ?? preset?.icon ?? Inbox;
  const resolvedTitle = title ?? preset?.title;
  const iconClasses = preset?.iconClasses ?? "text-slate-300 dark:text-gray-600";
  return (
    <div className={className ?? "flex flex-col items-center gap-2 py-14 text-center"}>
      <Icon className={cn("h-7 w-7", iconClasses)} />
      {resolvedTitle && <p className="text-sm font-medium text-slate-600 dark:text-gray-300">{resolvedTitle}</p>}
      <p className="text-sm text-slate-400 dark:text-gray-500">{description}</p>
      {action && (
        <Button size="sm" className="mt-2" onClick={action.onClick}>
          {action.icon && <action.icon className="h-3.5 w-3.5" />}
          {action.label}
        </Button>
      )}
    </div>
  );
}
