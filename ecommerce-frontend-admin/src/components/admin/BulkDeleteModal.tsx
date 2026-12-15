import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert, Timer, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, ApiError, errorMessages } from "@/lib/admin/api";
import { formatNumber } from "@/lib/admin/format";
import type { BulkDeleteResult } from "@/lib/admin/types";
import { buildBulkDeleteParams, type BulkTarget } from "@/lib/admin/bulk";
import { Spinner } from "./common";
import { toastSuccess } from "./notify";
import { useInvalidateAdmin } from "./hooks";

type Phase = "preflight" | "confirm" | "executing" | "skipped" | "conflict" | "expired" | "error";

interface Confirmation {
  message: string;
  count: number;
  preview: string[];
  token: string;
  expiresIn: number;
}

/**
 * Two-step bulk delete:
 *  1) DELETE <endpoint>?<target>          → 428 + confirmationToken
 *  2) DELETE <endpoint>?<target>&confirmationToken=…  → 200 { requested, deleted, skipped }
 */
export function BulkDeleteModal({
  open,
  onOpenChange,
  endpoint,
  target,
  title = "حذف گروهی",
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  endpoint: string;
  target: BulkTarget | null;
  title?: string;
  onCompleted?: (result: BulkDeleteResult) => void;
}) {
  const [phase, setPhase] = useState<Phase>("preflight");
  const [conf, setConf] = useState<Confirmation | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [result, setResult] = useState<BulkDeleteResult | null>(null);
  const deadline = useRef(0);
  const invalidate = useInvalidateAdmin();

  const preflight = useCallback(async () => {
    if (!target) return;
    setPhase("preflight");
    setErrors([]);
    setResult(null);
    setConf(null);
    let params: Record<string, string>;
    try {
      params = buildBulkDeleteParams(target);
    } catch (e) {
      setErrors(errorMessages(e));
      setPhase("error");
      return;
    }
    try {
      const res = await api.del<BulkDeleteResult>(endpoint, params);
      // Backend executed without asking for confirmation (unexpected but handled).
      if (res.data) finish(res.data, res.message);
    } catch (e) {
      if (e instanceof ApiError && e.status === 428) {
        const body = e.response.data as { message: string; data?: { count?: number; preview?: string[] }; meta?: { confirmationToken?: string; expiresInSeconds?: number } };
        const expiresIn = Number(body?.meta?.expiresInSeconds ?? 120);
        deadline.current = Date.now() + expiresIn * 1000;
        setRemaining(expiresIn);
        setConf({
          message: body?.message ?? e.message,
          count: Number(body?.data?.count ?? 0),
          preview: body?.data?.preview ?? [],
          token: String(body?.meta?.confirmationToken ?? ""),
          expiresIn,
        });
        setPhase("confirm");
      } else {
        setErrors(errorMessages(e));
        setPhase("error");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, target]);

  useEffect(() => {
    if (open && target) void preflight();
    if (!open) {
      setPhase("preflight");
      setConf(null);
    }
  }, [open, target, preflight]);

  // Live countdown for the confirmation token.
  useEffect(() => {
    if (phase !== "confirm") return;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) setPhase("expired");
    }, 250);
    return () => clearInterval(t);
  }, [phase]);

  function finish(data: BulkDeleteResult, message?: string) {
    setResult(data);
    toastSuccess(message || `${formatNumber(data.deleted)} مورد حذف شد`, `درخواست: ${formatNumber(data.requested)} — حذف‌شده: ${formatNumber(data.deleted)}`);
    void invalidate();
    onCompleted?.(data);
    if (data.skipped?.length) setPhase("skipped");
    else onOpenChange(false);
  }

  async function execute() {
    if (!target || !conf) return;
    setPhase("executing");
    try {
      const params = { ...buildBulkDeleteParams(target), confirmationToken: conf.token };
      const res = await api.del<BulkDeleteResult>(endpoint, params);
      finish(res.data ?? { requested: conf.count, deleted: conf.count, skipped: [] }, res.message);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setErrors(errorMessages(e));
        setPhase("conflict");
      } else {
        setErrors(errorMessages(e));
        setPhase("error");
      }
    }
  }

  const pct = conf ? (remaining / conf.expiresIn) * 100 : 0;
  const mm = Math.floor(remaining / 60);
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <Dialog open={open} onOpenChange={(v) => phase !== "executing" && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-danger" />
            {phase === "skipped" ? "گزارش موارد ردشده (Skipped)" : title}
          </DialogTitle>
          <DialogDescription>حذف گروهی با تایید دومرحله‌ای امن انجام می‌شود.</DialogDescription>
        </DialogHeader>

        {phase === "preflight" && (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Spinner /> در حال دریافت پیش‌نمایش و کد تایید از سرور…
          </div>
        )}

        {(phase === "confirm" || phase === "executing") && conf && (
          <div className="space-y-4">
            <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger-strong">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="leading-7">{conf.message}</p>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">تعداد موارد هدف</span>
              <Badge variant="danger" className="text-sm">
                {formatNumber(conf.count)} مورد
              </Badge>
            </div>
            {conf.preview.length > 0 && (
              <div className="rounded-lg border bg-muted/40">
                <div className="border-b px-3 py-2 text-xs font-semibold text-muted-foreground">
                  پیش‌نمایش ({formatNumber(conf.preview.length)} مورد نخست)
                </div>
                <ul className="scrollbar-right max-h-48 divide-y overflow-y-auto text-sm">
                  {conf.preview.map((p, i) => (
                    <li key={i} className="flex items-center gap-2 px-3 py-1.5">
                      <span className="w-5 text-xs text-muted-foreground">{formatNumber(i + 1)}</span>
                      <span className="truncate">{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Timer className="h-3.5 w-3.5" /> اعتبار کد تایید
                </span>
                <span className={remaining <= 20 ? "font-bold text-danger" : "font-semibold"}>
                  {formatNumber(mm)}:{ss.replace(/\d/g, (d) => formatNumber(Number(d)))}
                </span>
              </div>
              <Progress value={pct} className="h-2" />
            </div>
          </div>
        )}

        {phase === "expired" && (
          <StateBox tone="warning" title="کد تایید منقضی شد" text="مهلت ۱۲۰ ثانیه‌ای تایید به پایان رسید. برای ادامه، کد تایید جدید دریافت کنید." />
        )}

        {phase === "conflict" && (
          <StateBox tone="warning" title="موارد هدف تغییر کرده‌اند" items={errors} />
        )}

        {phase === "error" && <StateBox tone="danger" title="خطا در حذف گروهی" items={errors} />}

        {phase === "skipped" && result && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 text-sm">
              <Badge variant="neutral">درخواست‌شده: {formatNumber(result.requested)}</Badge>
              <Badge variant="success">
                <CheckCircle2 className="me-1 h-3 w-3" /> حذف‌شده: {formatNumber(result.deleted)}
              </Badge>
              <Badge variant="warning">ردشده: {formatNumber(result.skipped.length)}</Badge>
            </div>
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>عنوان</TableHead>
                    <TableHead>دلیل</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.skipped.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.title}</TableCell>
                      <TableCell className="text-warning-strong">{s.reason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          {(phase === "confirm" || phase === "executing") && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={phase === "executing"}>
                انصراف
              </Button>
              <Button variant="destructive" onClick={execute} disabled={phase === "executing" || remaining === 0}>
                {phase === "executing" ? <Spinner /> : <Trash2 />}
                تایید و حذف نهایی
              </Button>
            </>
          )}
          {(phase === "conflict" || phase === "expired") && (
            <Button variant="gold" onClick={() => void preflight()}>
              <RefreshCw />
              بروزرسانی و دریافت کد تایید جدید
            </Button>
          )}
          {(phase === "error" || phase === "skipped") && (
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              بستن
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StateBox({ tone, title, text, items }: { tone: "warning" | "danger"; title: string; text?: string; items?: string[] }) {
  const cls = tone === "warning" ? "border-warning/30 bg-warning-soft text-warning-strong" : "border-danger/30 bg-danger-soft text-danger-strong";
  return (
    <div className={`rounded-lg border p-4 text-sm ${cls}`}>
      <div className="mb-1 flex items-center gap-2 font-bold">
        <AlertTriangle className="h-4 w-4" /> {title}
      </div>
      {text && <p className="leading-7">{text}</p>}
      {items && (
        <ul className="list-disc space-y-1 ps-5">
          {items.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
