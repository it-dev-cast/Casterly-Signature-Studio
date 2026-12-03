import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Shared UI component pass (Master Data module review): every top-level
// page component wraps its content in the exact same `<div
// className="space-y-6">` (MasterDataPage.tsx and MasterDataReportPage.tsx
// included) -- the standard vertical rhythm between PageHeader, filter
// bars, and the main content grid described in CLAUDE.md's own page
// structure. One shared primitive instead of the same className string
// repeated at the top of every page; `space-y-6` is unchanged, so adopting
// this changes no page's visual layout.
//
// Responsive design pass (2026-09-01): `variant` implements the width rule
// COMPONENT_STANDARDS.md already documents PageContainer as owning but the
// component didn't actually apply. Renew is desktop/laptop-only (a
// separate app covers mobile), so the real question at 1920-3840px+ isn't
// "does this fit" -- it's "is a 1280px cap wasting the monitor." Two
// answers, by page shape:
//   - "reading" (default): forms, detail views, anything centered on
//     legible line length -- capped at max-w-7xl (1280px). No visual
//     change for any page that doesn't opt in below.
//   - "workspace": pages whose main content IS a dense data grid (line-
//     item entry, reports, big EnterpriseTable listings) -- no additional
//     cap of its own, so the page uses the full width AppShell's outer
//     wrapper allows (1800px -- widened in the same pass, specifically so
//     this variant wouldn't be a no-op nested inside a narrower shell) --
//     a 4K monitor shows more rows/columns instead of more blank margin.
//     Still bounded by that outer 1800px, not full-bleed: an uncapped
//     table on a 5120px ultrawide would just stretch columns into
//     awkward gaps, not add useful density.
export interface PageContainerProps {
  children: ReactNode;
  className?: string;
  variant?: "reading" | "dashboard" | "workspace";
}

export function PageContainer({ children, className, variant = "reading" }: PageContainerProps) {
  return (
    <div
      className={cn(
        "min-w-0 w-full space-y-6",
        variant === "reading" && "mx-auto max-w-7xl",
        variant === "dashboard" && "mx-auto max-w-[2400px]",
        className
      )}
    >
      {children}
    </div>
  );
}
