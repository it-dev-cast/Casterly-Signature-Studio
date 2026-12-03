import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, rows = 3, ...props }, ref) => (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(
        // Design-system consistency pass (2026-07-27): same widened
        // 4px/10% "premium focus glow" as Input.tsx -- see that file's
        // comment.
        "flex min-h-[60px] w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-muted)] px-3 py-2 text-sm text-slate-900 shadow-sm transition-colors placeholder:text-slate-400 focus:border-primary-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:border-primary-500 dark:focus:bg-gray-900 dark:focus:ring-primary-500/10",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";
