import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Shared UI component pass (Master Data module review): every list/detail
// screen that needs a full-panel "loading" state (as opposed to a Button's
// own inline `isLoading` spinner, or EnterpriseTable's built-in row-loading
// state) previously hand-rolled its own centered Loader2 block at the call
// site. One small shared primitive instead, built from the same Loader2
// icon Button.tsx already uses -- no new icon set, no new animation.
export interface LoadingIndicatorProps {
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<LoadingIndicatorProps["size"]>, string> = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-8 w-8",
};

export function LoadingIndicator({ label, size = "md", className }: LoadingIndicatorProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 py-8 text-slate-400 dark:text-gray-500", className)}>
      <Loader2 className={cn("animate-spin", SIZE_CLASSES[size])} />
      {label && <p className="text-sm">{label}</p>}
    </div>
  );
}
