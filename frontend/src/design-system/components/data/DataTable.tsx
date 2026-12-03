import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/design-system/components/ui/table";
import { Skeleton } from "@/design-system/components/ui/skeleton";
import { EmptyState } from "@/design-system/components/data/EmptyState";
import { Pagination } from "@/design-system/components/data/Pagination";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** API sort_by value; makes the header clickable. */
  sortKey?: string;
  className?: string;
  /** Hide on small screens to keep the table readable. */
  hideBelow?: "md" | "lg" | "xl";
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  error?: string | null;
  emptyTitle?: string;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  selectedKey?: string | number | null;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  onSort?: (sortKey: string) => void;
  pagination?: {
    offset: number;
    limit: number;
    total: number;
    canGoNext: boolean;
    canGoPrevious: boolean;
    onNext: () => void;
    onPrevious: () => void;
  };
}

const HIDE: Record<NonNullable<Column<unknown>["hideBelow"]>, string> = {
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
  xl: "hidden xl:table-cell",
};

/** Standard list table: sortable headers, loading rows, empty/error state, paging. */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  error,
  emptyTitle,
  emptyMessage = "Nothing to show yet.",
  onRowClick,
  selectedKey,
  sortBy,
  sortDir,
  onSort,
  pagination,
}: DataTableProps<T>) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => {
                const active = column.sortKey && sortBy === column.sortKey;
                const SortIcon = !active ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
                return (
                  <TableHead
                    key={column.key}
                    className={cn(column.className, column.hideBelow && HIDE[column.hideBelow])}
                    aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
                  >
                    {column.sortKey && onSort ? (
                      <button
                        type="button"
                        onClick={() => onSort(column.sortKey!)}
                        className="inline-flex items-center gap-1 rounded hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:hover:text-gray-100"
                      >
                        {column.header}
                        <SortIcon className={cn("h-3.5 w-3.5", !active && "opacity-40")} />
                      </button>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && rows.length === 0
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    {columns.map((column) => (
                      <TableCell key={column.key} className={cn(column.hideBelow && HIDE[column.hideBelow])}>
                        <Skeleton className="h-4 w-full max-w-[160px]" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : rows.map((row) => {
                  const key = rowKey(row);
                  return (
                    <TableRow
                      key={key}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      onKeyDown={
                        onRowClick
                          ? (e) => {
                              if (e.key === "Enter") onRowClick(row);
                            }
                          : undefined
                      }
                      tabIndex={onRowClick ? 0 : undefined}
                      className={cn(
                        onRowClick && "cursor-pointer focus-visible:outline-none focus-visible:bg-primary-50/60 dark:focus-visible:bg-white/[0.04]",
                        selectedKey === key && "bg-primary-50/70 dark:bg-white/[0.05]",
                        loading && "opacity-60"
                      )}
                    >
                      {columns.map((column) => (
                        <TableCell key={column.key} className={cn(column.className, column.hideBelow && HIDE[column.hideBelow])}>
                          {column.cell(row)}
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })}
          </TableBody>
        </Table>
      </div>
      {!loading && error && <EmptyState variant="error" description={error} />}
      {!loading && !error && rows.length === 0 && <EmptyState variant="search" title={emptyTitle} description={emptyMessage} />}
      {pagination && (
        <Pagination
          skip={pagination.offset}
          limit={pagination.limit}
          total={pagination.total}
          canGoNext={pagination.canGoNext}
          canGoPrevious={pagination.canGoPrevious}
          onNext={pagination.onNext}
          onPrevious={pagination.onPrevious}
        />
      )}
    </div>
  );
}
