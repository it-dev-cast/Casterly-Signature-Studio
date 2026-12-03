import * as React from "react";
import { cn } from "@/lib/utils";

// Plain semantic <table> primitives (no Radix needed here, matching
// ShadCN's own table.tsx) -- the styled base that EnterpriseTable.tsx
// builds its sorting/selection/pagination behavior on top of.
// Decision 2026-07-22c: this used to wrap <table> in its own
// `overflow-x-auto` div. Per the CSS Overflow spec, setting overflow-x to
// anything but `visible` forces the *computed* overflow-y to `auto` too
// (the "used value" swap) -- so that div was quietly a second, independent
// scroll container nested directly under EnterpriseTable's sticky
// `<thead>`. When a caller also wraps EnterpriseTable in a bounded-height,
// `overflow-scroll` div (PULSE Diagnostics' maxBodyHeight), `sticky top-0`
// pins to its *nearest* scrolling ancestor -- which was this inner div, not
// the outer one -- so the header never actually froze, and in some
// browsers the two nested auto-scroll containers fought over wheel/scroll
// events, presenting as "the vertical scrollbar doesn't work" (the exact
// bug this decision fixes). EnterpriseTable.tsx now owns the one and only
// scroll container (always horizontal, additionally vertical+bounded when
// `maxBodyHeight` is passed) -- this div is now a plain, non-scrolling
// wrapper, kept only for the `relative` positioning context sticky columns
// need.
export const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ className, ...props }, ref) => (
    <div className="relative w-full">
      <table ref={ref} className={cn("w-full caption-bottom text-sm", className)} {...props} />
    </div>
  )
);
Table.displayName = "Table";

export const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    // Casterly visual-language pass (2026-07-31): softly tinted muted
    // header background added (brief: "softly tinted muted header"),
    // keeping the existing Primary calibration rule underneath it.
    <thead
      ref={ref}
      className={cn("border-b border-black/[0.07] bg-slate-50 dark:border-white/10 dark:bg-gray-800/60", className)}
      {...props}
    />
  )
);
TableHeader.displayName = "TableHeader";

export const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <tbody className={cn("divide-y divide-slate-100 dark:divide-gray-800", className)} ref={ref} {...props} />
  )
);
TableBody.displayName = "TableBody";

export const TableFooter = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <tfoot
      ref={ref}
      className={cn("border-t border-slate-200 bg-slate-50/60 font-medium dark:border-gray-800 dark:bg-gray-800/40", className)}
      {...props}
    />
  )
);
TableFooter.displayName = "TableFooter";

export const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    // Calibration re-theme (decision 2026-07-24): hover tint keyed to
    // Primary instead of plain slate, matching the header rule above.
    <tr
      ref={ref}
      className={cn(
        "transition-colors hover:bg-slate-50 data-[state=selected]:bg-primary-50/60 dark:hover:bg-primary-500/[0.07] dark:data-[state=selected]:bg-primary-500/10",
        className
      )}
      {...props}
    />
  )
);
TableRow.displayName = "TableRow";

export const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <th
      ref={ref}
      scope="col"
      className={cn(
        "font-table-head h-10 border-r border-black/[0.07] px-3 text-left align-middle text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500 last:border-r-0 dark:border-white/10 dark:text-gray-400",
        className
      )}
      {...props}
    />
  )
);
TableHead.displayName = "TableHead";

export const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <td ref={ref} className={cn("px-3 py-3 align-middle text-slate-700 dark:text-gray-300", className)} {...props} />
  )
);
TableCell.displayName = "TableCell";

export const TableCaption = React.forwardRef<HTMLTableCaptionElement, React.HTMLAttributes<HTMLTableCaptionElement>>(
  ({ className, ...props }, ref) => (
    <caption ref={ref} className={cn("mt-4 text-sm text-slate-500 dark:text-gray-400", className)} {...props} />
  )
);
TableCaption.displayName = "TableCaption";
