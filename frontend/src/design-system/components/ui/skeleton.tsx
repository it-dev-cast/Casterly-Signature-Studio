import { cn } from "@/lib/utils";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  // Enterprise Design System pass (decision 2026-07-20a, "Loading
  // Experience" gap): Skeleton was a single bare rectangle with no shape
  // variants, so every text-line/avatar-circle placeholder had to hand-roll
  // its own height/rounding at the call site instead of reusing one
  // component. `rect` (default) is byte-identical to the old behavior --
  // every existing call site is unaffected.
  variant?: "rect" | "text" | "circle";
}

const VARIANT_CLASSES: Record<NonNullable<SkeletonProps["variant"]>, string> = {
  rect: "rounded-md",
  text: "h-4 rounded",
  circle: "rounded-full",
};

// Re-identity pass (2026-07-26): swapped the flat opacity pulse for a
// shimmer sweep (the brief's "Animated Skeleton Loading") -- the overlay
// div carries the animated gradient so the base placeholder color is
// untouched underneath it.
export function Skeleton({ className, variant = "rect", ...props }: SkeletonProps) {
  return (
    <div
      className={cn("relative overflow-hidden bg-slate-200 dark:bg-gray-800", VARIANT_CLASSES[variant], className)}
      {...props}
    >
      <div className="skeleton-shimmer absolute inset-0" aria-hidden="true" />
    </div>
  );
}
