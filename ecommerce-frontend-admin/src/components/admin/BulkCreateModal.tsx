import { useState, type ReactNode } from "react";
import { AlertTriangle, Plus, Trash2, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessages } from "@/lib/admin/api";
import { formatNumber } from "@/lib/admin/format";
import { cn } from "@/lib/utils";
import { Spinner } from "./common";
import { rowsFromErrors, toastSuccess } from "./notify";
import { useInvalidateAdmin } from "./hooks";

export interface BulkColumn<R> {
  key: string;
  label: string;
  className?: string;
  render: (row: R, set: (patch: Partial<R>) => void) => ReactNode;
}

/** Multi-row builder + JSON tab for POST /api/<module>/bulk (1..100 rows, atomic). */
export function BulkCreateModal<R extends Record<string, unknown>>({
  open,
  onOpenChange,
  title,
  description,
  endpoint,
  emptyRow,
  columns,
  toPayload,
  jsonExample,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  endpoint: string;
  emptyRow: () => R;
  columns: BulkColumn<R>[];
  toPayload: (row: R) => Record<string, unknown>;
  jsonExample: string;
}) {
  const [tab, setTab] = useState<"rows" | "json">("rows");
  const [rows, setRows] = useState<R[]>(() => [emptyRow(), emptyRow()]);
  const [json, setJson] = useState(jsonExample);
  const [errors, setErrors] = useState<string[]>([]);
  const [badRows, setBadRows] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const invalidate = useInvalidateAdmin();

  const update = (i: number, patch: Partial<R>) => setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  async function submit() {
    setErrors([]);
    setBadRows(new Set());
    let payload: unknown[];
    if (tab === "rows") payload = rows.map(toPayload);
    else {
      try {
        const parsed = JSON.parse(json);
        if (!Array.isArray(parsed)) throw new Error("JSON باید یک آرایه باشد.");
        payload = parsed;
      } catch (e) {
        setErrors([`JSON نامعتبر است: ${(e as Error).message}`]);
        return;
      }
    }
    if (payload.length < 1 || payload.length > 100) {
      setErrors(["تعداد ردیف‌ها باید بین ۱ تا ۱۰۰ باشد."]);
      return;
    }
    setLoading(true);
    try {
      const res = await api.post<unknown[]>(endpoint, payload);
      toastSuccess(res.message || `${formatNumber(payload.length)} مورد ایجاد شد`);
      await invalidate();
      setRows([emptyRow(), emptyRow()]);
      onOpenChange(false);
    } catch (e) {
      const msgs = errorMessages(e);
      setErrors(msgs);
      setBadRows(rowsFromErrors(msgs));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" /> {title}
          </DialogTitle>
          <DialogDescription>{description ?? "ایجاد ۱ تا ۱۰۰ مورد در یک درخواست اتمیک؛ در صورت خطا هیچ موردی ثبت نمی‌شود."}</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => setTab(v as "rows" | "json")}>
          <TabsList>
            <TabsTrigger value="rows">فرم ردیفی ({formatNumber(rows.length)})</TabsTrigger>
            <TabsTrigger value="json">ورود JSON</TabsTrigger>
          </TabsList>
          <TabsContent value="rows" className="space-y-2">
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-muted/60 text-xs text-muted-foreground">
                  <tr>
                    <th className="w-10 p-2">#</th>
                    {columns.map((c) => (
                      <th key={c.key} className={cn("p-2 text-start font-semibold", c.className)}>
                        {c.label}
                      </th>
                    ))}
                    <th className="w-10 p-2" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={i} className={cn("border-t align-top", badRows.has(i + 1) && "bg-danger-soft ring-1 ring-inset ring-danger/40")}>
                      <td className={cn("p-2 text-center text-xs font-bold", badRows.has(i + 1) ? "text-danger" : "text-muted-foreground")}>
                        {formatNumber(i + 1)}
                      </td>
                      {columns.map((c) => (
                        <td key={c.key} className={cn("p-1.5", c.className)}>
                          {c.render(row, (p) => update(i, p))}
                        </td>
                      ))}
                      <td className="p-1.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-danger"
                          disabled={rows.length <= 1}
                          onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))}
                          aria-label="حذف ردیف"
                        >
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button variant="outline" size="sm" disabled={rows.length >= 100} onClick={() => setRows((rs) => [...rs, emptyRow()])}>
              <Plus /> افزودن ردیف
            </Button>
          </TabsContent>
          <TabsContent value="json">
            <Textarea value={json} onChange={(e) => setJson(e.target.value)} dir="ltr" className="min-h-72 text-left font-mono text-xs" />
          </TabsContent>
        </Tabs>
        {errors.length > 0 && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger-strong">
            <div className="mb-1 flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4" /> خطاهای اعتبارسنجی ({formatNumber(errors.length)})
            </div>
            <div className="scrollbar-right max-h-40 overflow-y-auto">
              <ul className="list-disc space-y-1 ps-5">
                {errors.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            انصراف
          </Button>
          <Button variant="gold" onClick={submit} disabled={loading}>
            {loading && <Spinner />}
            ثبت گروهی
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
