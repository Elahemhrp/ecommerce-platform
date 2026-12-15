import { Check, CheckCircle2, Copy, MapPin, MessageSquareText, Sparkles, Truck, Wallet } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { faDigits, jday, price } from "@/lib/format";
import { cn } from "@/lib/utils";

export const SMS_NOTICE = "پیامک تایید سفارش و کد رهگیری به شماره موبایل شما ارسال شد";

/** "الهه عزیز" — first name, else full name, else a neutral fallback. */
export const greetName = (u?: { firstName?: string | undefined; lastName?: string | undefined } | null) =>
  u?.firstName?.trim() || [u?.firstName, u?.lastName].filter(Boolean).join(" ") || "کاربر";

/** Celebratory emerald/gold header shared by the checkout dialog and the post-payment screen. */
export function SuccessBadge({ className }: { className?: string }) {
  return (
    <div className={cn("relative mx-auto grid size-20 place-items-center", className)} aria-hidden="true">
      <span className="absolute inset-0 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-[0_10px_30px_-8px] shadow-emerald-500/60 animate-in zoom-in-50 duration-500" />
      <span className="absolute -inset-1.5 rounded-full border-2 border-gold/60" />
      <CheckCircle2 className="relative size-11 text-white" strokeWidth={2.4} />
      <Sparkles className="absolute -top-1.5 -end-1.5 size-6 text-gold" />
      <Sparkles className="absolute -bottom-1 -start-2 size-4 text-gold-soft" />
    </div>
  );
}

export function SmsBadge() {
  return (
    <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm font-medium leading-6 text-emerald-700 dark:text-emerald-300">
      <MessageSquareText className="mt-0.5 size-4 shrink-0" /> {SMS_NOTICE}
    </p>
  );
}

/** Highlighted badge that copies its raw value to the clipboard. */
export function CopyBadge({ label, value, display }: { label: string; value: string; display?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      toast.success(`${label} کپی شد`);
      setTimeout(() => setDone(false), 1800);
    } catch { toast.error("کپی انجام نشد؛ کد را به‌صورت دستی انتخاب کنید."); }
  };
  return (
    <button type="button" onClick={copy} aria-label={`کپی ${label}`}
      className="inline-flex min-h-[36px] max-w-full items-center gap-2 rounded-full border border-gold/50 bg-gold/10 px-3 py-1.5 text-sm font-black text-gold transition hover:bg-gold/20">
      <span className="truncate tabular-nums" dir="ltr">{display ?? value}</span>
      {done ? <Check className="size-4 shrink-0" /> : <Copy className="size-4 shrink-0" />}
    </button>
  );
}

export type ReceiptData = {
  orderId: number | string;
  /** Omit before payment: the tracking code only exists once the payment is confirmed. */
  trackingCode?: string | undefined;
  finalAmount: number;
  shippingCost: number;
  estimatedDelivery?: string | null | undefined;
  recipient?: string | undefined;
  address?: string | undefined;
};

function Row({ icon, label, children, stack }: { icon?: ReactNode; label: string; children: ReactNode; stack?: boolean }) {
  return (
    <div className={cn("flex gap-2 py-3", stack ? "flex-col" : "flex-wrap items-center justify-between")}>
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-gold">{icon}{label}</dt>
      <dd className="min-w-0 text-sm font-bold leading-7">{children}</dd>
    </div>
  );
}

/** Estimated delivery as a Persian date; an unparsable value is shown as it came. */
const deliveryDay = (d?: string | null) => {
  if (!d) return "—";
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? d : jday(t);
};

/** Structured receipt: order number, tracking code, payable amount, delivery estimate, recipient address. */
export function OrderReceipt({ r }: { r: ReceiptData }) {
  return (
    <dl dir="rtl" className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 text-right dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-800/40">
      <Row label="شماره سفارش"><CopyBadge label="شماره سفارش" value={String(r.orderId)} display={`#${faDigits(r.orderId)}`} /></Row>
      {r.trackingCode && <Row label="کد رهگیری سفارش"><CopyBadge label="کد رهگیری سفارش" value={r.trackingCode} display={faDigits(r.trackingCode)} /></Row>}
      <Row icon={<Wallet />} label="مبلغ کل" stack>
        <span className="text-gold">{price(r.finalAmount)}</span> <span className="font-medium text-muted-foreground">شامل {price(r.shippingCost)} هزینه ارسال</span>
      </Row>
      <Row icon={<Truck />} label="تحویل تخمینی">{deliveryDay(r.estimatedDelivery)}</Row>
      {(r.recipient || r.address) && (
        <Row icon={<MapPin />} label="آدرس تحویل" stack>
          {r.recipient && <span className="block">{r.recipient}</span>}
          {r.address && <span className="block font-medium text-muted-foreground">{faDigits(r.address)}</span>}
        </Row>
      )}
    </dl>
  );
}
