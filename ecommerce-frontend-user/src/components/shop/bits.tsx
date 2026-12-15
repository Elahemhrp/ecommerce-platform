import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { faNum, normalizePagination, type AnyPagination } from "@/lib/format";

const tone = {
  success: "bg-success/15 text-success border-success/30",
  warning: "bg-warning/15 text-warning border-warning/30",
  info: "bg-info/15 text-info border-info/30",
  danger: "bg-danger/15 text-danger border-danger/30",
  muted: "bg-muted text-muted-foreground border-border",
  gold: "bg-gold/15 text-gold border-gold/30",
};
export type Tone = keyof typeof tone;

const STATUS: Record<string, [string, Tone]> = {
  success: ["موفق", "success"], approved: ["تایید شده", "success"], delivered: ["تحویل شده", "success"],
  pending: ["در انتظار", "warning"], open: ["در انتظار", "warning"], medium: ["متوسط", "warning"],
  processing: ["در حال پردازش", "info"], shipped: ["ارسال شده", "info"], answered: ["پاسخ داده شده", "info"],
  failed: ["ناموفق", "danger"], rejected: ["رد شده", "danger"], cancelled: ["لغو شده", "danger"], critical: ["بحرانی", "danger"],
  refunded: ["مسترد شده", "muted"], closed: ["بسته", "muted"], low: ["کم", "muted"], high: ["زیاد", "danger"],
  normal: ["ارسال عادی", "muted"], express: ["ارسال پیشتاز", "gold"],
  zarinpal: ["زرین‌پال", "gold"], idpay: ["آیدی‌پی", "info"], nextpay: ["نکست‌پی", "info"],
  view: ["بازدید", "muted"], click: ["کلیک", "info"], add_to_cart: ["افزودن به سبد", "warning"], wishlist: ["علاقه‌مندی", "danger"], purchase: ["خرید", "success"],
  payment: ["پرداخت", "muted"], order: ["سفارش", "muted"], product: ["محصول", "muted"], technical: ["فنی", "muted"], other: ["سایر", "muted"],
};
export const statusLabel = (s: string) => STATUS[s]?.[0] ?? s;

export function Pill({ children, t = "muted", className }: { children: ReactNode; t?: Tone; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium", tone[t], className)}>{children}</span>;
}
export function StatusBadge({ s, label }: { s: string; label?: string }) {
  const [l, t] = STATUS[s] ?? [s, "muted" as Tone];
  return <Pill t={t}>{label ?? l}</Pill>;
}

export function Stars({ value, size = 14, onChange }: { value: number; size?: number; onChange?: (v: number) => void }) {
  return (
    <div className="inline-flex gap-0.5" dir="ltr">
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" disabled={!onChange} onClick={() => onChange?.(i)} className={onChange ? "cursor-pointer" : "cursor-default"} aria-label={`${i} ستاره`}>
          <Star style={{ width: size, height: size }} className={i <= Math.round(value) ? "fill-gold text-gold" : "text-muted-foreground/40"} />
        </button>
      ))}
    </div>
  );
}

export function Pagination({ pagination, onPage }: { pagination?: AnyPagination; onPage: (p: number) => void }) {
  const { page, totalPages, total } = normalizePagination(pagination);
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1);
  return (
    <nav className="mt-6 flex flex-wrap items-center justify-center gap-1.5" aria-label="صفحه‌بندی">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="grid size-9 place-items-center rounded-lg border bg-card disabled:opacity-40"><ChevronRight className="size-4" /></button>
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1.5">
          {i > 0 && pages[i - 1] !== p - 1 && <span className="text-muted-foreground">…</span>}
          <button onClick={() => onPage(p)} className={cn("size-9 rounded-lg border text-sm", p === page ? "border-gold bg-gold text-gold-foreground" : "bg-card hover:border-gold")}>{faNum(p)}</button>
        </span>
      ))}
      <button disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="grid size-9 place-items-center rounded-lg border bg-card disabled:opacity-40"><ChevronLeft className="size-4" /></button>
      <span className="ms-2 text-xs text-muted-foreground">{faNum(total)} مورد</span>
    </nav>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed bg-card/50 p-10 text-center">
      {icon && <div className="grid size-14 place-items-center rounded-full bg-gold/10 text-gold">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-2xl border bg-card p-4 shadow-card sm:p-6", className)}>
      {(title || action) && <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="min-w-0 text-lg font-bold">{title}</h2>{action}</div>}
      {children}
    </section>
  );
}

export function FieldLabel({ label, hint, error, children }: { label: string; hint?: string | undefined; error?: string | undefined; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-right text-sm">
      <span className="font-semibold">{label}</span>
      {children}
      {error ? <span role="alert" className="text-xs font-medium text-danger">{error}</span> : hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** Red border for a field that failed validation (pass the field's error message). */
export const invalidCls = (error?: string) => (error ? "border-danger focus-visible:ring-danger" : "");

export const selectCls = "h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

export function Skel({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-muted", className)} />;
}
