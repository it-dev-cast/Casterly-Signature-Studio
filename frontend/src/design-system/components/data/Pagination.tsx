import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/design-system/components/ui/button";

interface PaginationProps {
  skip: number;
  limit: number;
  total: number;
  canGoNext: boolean;
  canGoPrevious: boolean;
  onNext: () => void;
  onPrevious: () => void;
}

// Mirrors the shared Page<T> envelope (skip/limit/total) every module's
// list endpoint returns -- design-system replacement for the legacy
// components/ui/Pagination.tsx, same behavior, built on the new Button.
export function Pagination({ skip, limit, total, canGoNext, canGoPrevious, onNext, onPrevious }: PaginationProps) {
  if (total === 0) return null;

  const rangeStart = skip + 1;
  const rangeEnd = Math.min(skip + limit, total);

  return (
    <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 dark:border-gray-800">
      <p className="text-sm text-slate-500 dark:text-gray-400">
        Showing <span className="font-medium text-slate-700 dark:text-gray-200">{rangeStart}</span> to{" "}
        <span className="font-medium text-slate-700 dark:text-gray-200">{rangeEnd}</span> out of{" "}
        <span className="font-medium text-slate-700 dark:text-gray-200">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={onPrevious} disabled={!canGoPrevious} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={onNext} disabled={!canGoNext} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
