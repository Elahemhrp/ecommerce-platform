import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/admin/format";

/** Selection toolbar for the two-step bulk delete flow. */
export function BulkBar({
  count,
  onClear,
  onDeleteSelected,
  onDeleteAll,
  allLabel,
  extra,
}: {
  count: number;
  onClear: () => void;
  onDeleteSelected: () => void;
  onDeleteAll?: () => void;
  allLabel?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed bg-card/60 px-3 py-2 text-sm">
      <span className="text-muted-foreground">
        {count > 0 ? <>{formatNumber(count)} مورد انتخاب شده</> : "برای حذف گروهی ردیف‌ها را انتخاب کنید"}
      </span>
      {count > 0 && (
        <Button size="sm" variant="ghost" onClick={onClear}>
          لغو انتخاب
        </Button>
      )}
      {count > 100 && <span className="text-xs text-danger">حداکثر ۱۰۰ مورد</span>}
      <div className="ms-auto flex flex-wrap gap-2">
        {extra}
        <Button size="sm" variant="soft-danger" disabled={count === 0 || count > 100} onClick={onDeleteSelected}>
          <Trash2 /> حذف موارد انتخابی
        </Button>
        {onDeleteAll && (
          <Button size="sm" variant="outline" className="border-danger/40 text-danger hover:bg-danger-soft" onClick={onDeleteAll}>
            <Trash2 /> {allLabel ?? "حذف همه"}
          </Button>
        )}
      </div>
    </div>
  );
}
