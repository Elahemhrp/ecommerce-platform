import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { normalizePagination } from "@/lib/admin/api";
import { formatNumber } from "@/lib/admin/format";
import { LIMITS } from "@/lib/admin/labels";

/** Unified pagination for both backend formats ({total,page,totalPages} and {totalItems,currentPage,...}). */
export function AdminPagination({
  pagination,
  limit,
  onPageChange,
  onLimitChange,
}: {
  pagination?: Record<string, unknown> | null;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}) {
  const p = normalizePagination(pagination as Record<string, unknown>);
  const from = p.total === 0 ? 0 : (p.page - 1) * limit + 1;
  const to = Math.min(p.total, p.page * limit);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-sm sm:flex-row">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span>
          نمایش {formatNumber(from)} تا {formatNumber(to)} از {formatNumber(p.total)} مورد
        </span>
        <Select value={String(limit)} onValueChange={(v) => onLimitChange(Number(v))}>
          <SelectTrigger className="h-8 w-20" aria-label="تعداد در صفحه">
            <SelectValue />
          </SelectTrigger>
          <SelectContent avoidCollisions>
            {LIMITS.map((l) => (
              <SelectItem key={l} value={String(l)}>
                {formatNumber(l)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" className="h-8 w-8" disabled={!p.hasPrev} onClick={() => onPageChange(1)} aria-label="صفحه اول">
          <ChevronsRight />
        </Button>
        <Button variant="outline" size="icon" className="h-8 w-8" disabled={!p.hasPrev} onClick={() => onPageChange(p.page - 1)} aria-label="صفحه قبل">
          <ChevronRight />
        </Button>
        <span className="min-w-24 text-center font-medium">
          صفحه {formatNumber(p.page)} از {formatNumber(p.totalPages)}
        </span>
        <Button variant="outline" size="icon" className="h-8 w-8" disabled={!p.hasNext} onClick={() => onPageChange(p.page + 1)} aria-label="صفحه بعد">
          <ChevronLeft />
        </Button>
        <Button variant="outline" size="icon" className="h-8 w-8" disabled={!p.hasNext} onClick={() => onPageChange(p.totalPages)} aria-label="صفحه آخر">
          <ChevronsLeft />
        </Button>
      </div>
    </div>
  );
}
