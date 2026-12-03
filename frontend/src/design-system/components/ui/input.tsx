import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        // Renew 2026 rebrand (decision 2026-07-23): focus ring
        // rebranded from Teal to Deep Enterprise Blue.
        // Design-system consistency pass (2026-07-27): focus ring widened
        // 2px/20% -> 4px/10% -- the same soft "premium focus glow" the
        // Login screen's own inputs already used locally (LoginPage.tsx's
        // now-redundant-but-harmless inputClassName), now the shared
        // default so every form field in the app gets it, not just Login.
        // IMS-style register (2026-11-16): 36px field, 6px radius, soft
        // #f8fafc fill and a thin 1px focus ring, as in IMS forms.
        // Casterly visual-language pass (2026-07-31): height bumped
        // 36px -> 40px ("Inputs approximately 40-44px high"), background
        // moved to a soft muted tint (brief: "Soft muted input background"),
        // turning white on focus so typed text stays maximally legible.
        "flex h-9 w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-muted)] px-3 py-1.5 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-400 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:border-primary-500 dark:focus:bg-gray-900 dark:focus:ring-primary-500/10",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
