import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FormSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

// UX audit (checklist pass, "Forms" standards -- section headers, better
// grouping): long forms (Purchase Orders is the app's largest, at 5
// logically distinct groups of fields) previously rendered as one
// undifferentiated stack of inputs with only the Line Items block singled
// out with its own caption. A user scanning the form had no visual anchor
// for "where am I" beyond field labels themselves. FormSection gives every
// group of related fields a consistent caption (+ optional one-line
// description for context), purely a layout wrapper -- it renders its
// children exactly as given, so no field's value/handler/validation is
// touched by adopting it.
export function FormSection({ title, description, children, className }: FormSectionProps) {
  return (
    <div className={cn("space-y-3", className)}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-gray-500">{title}</p>
        {description && <p className="mt-0.5 text-xs text-slate-400 dark:text-gray-500">{description}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

// A thin visual divider between sections -- lighter than a full <hr>,
// used instead of relying purely on spacing so long forms (Purchase
// Orders, Register & Tag) have a clear scan boundary between groups.
export function FormSectionDivider() {
  return <div className="border-t border-slate-100 dark:border-gray-800/70" />;
}
