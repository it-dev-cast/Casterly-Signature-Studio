import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface AlertProps {
  variant?: "error" | "success" | "warning" | "info";
  children: ReactNode;
}

// Design-system replacement for the legacy components/ui/Alert.tsx -- same
// FastAPI-error-message display contract (getApiErrorMessage feeds this
// directly), restyled with the new soft-shadow/rounded-lg surface.
export function Alert({ variant = "error", children }: AlertProps) {
  const isError = variant === "error";
  const isWarning = variant === "warning";
  const isInfo = variant === "info";
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm shadow-soft",
        isError
          // Renew 2026 rebrand (decision 2026-07-23): error tone repointed
          // from plain red to Ruby (--color-ruby-*), matching Button/Badge's
          // already-rebranded destructive tone.
          ? "border-ruby-200 bg-ruby-50 text-ruby-700 dark:border-ruby-900/50 dark:bg-ruby-900/40 dark:text-ruby-400"
          : isWarning
            ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-400"
            : isInfo
              ? "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300"
              : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-400"
      )}
    >
      {isError || isWarning ? (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : isInfo ? (
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{children}</span>
    </div>
  );
}
