import { Link } from "@tanstack/react-router";
import { CalendarDays, ChevronLeft, Eye, EyeOff, KeyRound, LocateFixed, Mail, MapPin, Package, Pencil, Phone, ShieldCheck, ShieldAlert, SlidersHorizontal, Star, Trash2, Truck, User as UserIcon } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, setToken } from "@/lib/api";
import { blankAddress, type SavedAddress } from "@/lib/address-book";
import { fillMessage, useMapAddress } from "@/lib/geocode";
import { findProvince } from "@/lib/iran-geo";
import { ProvinceCitySelects } from "./GeoFields";
import { useProductsById } from "@/lib/account";
import { faDigits, faNum, jdate, normalizePhone, price, toEnDigits } from "@/lib/format";
import { toastErr, useAuth } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { LazyMap } from "./LazyMap";
import { FieldLabel, Pill, StatusBadge, statusLabel } from "./bits";

/** Uniform form control sizing inside the account panel. */
export const fieldCls = "h-11 rounded-2xl text-right";
export const fieldSelectCls = "h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

export const ORDER_LABEL: Record<string, string> = { pending: "در انتظار", processing: "در حال پردازش", shipped: "ارسال شده", delivered: "تحویل شده", cancelled: "لغو شده" };
export const PAY_LABEL: Record<string, string> = { pending: "پرداخت در انتظار", success: "پرداخت شده", failed: "پرداخت ناموفق", refunded: "مسترد شده" };

/** Shared card surface for order / transaction / info cards (light + dark). */
export const cardSurface = "rounded-2xl border border-slate-200 bg-white text-right shadow-sm transition-all dark:border-slate-800 dark:bg-slate-900";

export function PageTitle({ title, desc, action }: { title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-black sm:text-2xl">{title}</h1>
        {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ to, label, value, icon, tone }: { to: string; label: string; value: number | undefined; icon: ReactNode; tone: string }) {
  return (
    <Link to={to} className="group flex min-h-[44px] flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card transition hover:border-gold sm:p-5">
      <span className={cn("grid size-10 place-items-center rounded-xl", tone)}>{icon}</span>
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-2xl font-black">{value === undefined ? "…" : faNum(value)}</span>
    </Link>
  );
}

/** Pill tabs with Persian count badges; scrolls horizontally on narrow screens. */
export function FilterTabs({ tabs, value, onChange, counts }: { tabs: [string, string][]; value: string; onChange: (v: string) => void; counts?: Record<string, number> }) {
  return (
    <div className="no-scrollbar -mx-4 mb-4 flex items-center gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0" role="tablist">
      {tabs.map(([k, l]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={cn("flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm transition", value === k ? "border-navy bg-navy text-navy-foreground dark:border-gold dark:bg-gold dark:text-gold-foreground" : "bg-card hover:border-gold")}>
          {l}
          {counts && <span className={cn("grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold leading-5", value === k ? "bg-gold text-gold-foreground dark:bg-navy dark:text-navy-foreground" : "bg-muted text-muted-foreground")}>{faNum(counts[k] ?? 0)}</span>}
        </button>
      ))}
    </div>
  );
}

/** "More filters" toggle that keeps secondary filters out of the way on mobile. */
export function MoreFilters({ children, active }: { children: ReactNode; active?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-4">
      <Button variant="outline" className="min-h-[44px] rounded-xl" onClick={() => setOpen(!open)} aria-expanded={open}>
        <SlidersHorizontal /> فیلترهای بیشتر {!!active && <span className="grid min-w-5 place-items-center rounded-full bg-gold px-1.5 text-[11px] font-bold leading-5 text-gold-foreground">{faNum(active)}</span>}
      </Button>
      {open && <div className="mt-3 grid grid-cols-1 gap-3 rounded-2xl border bg-muted/30 p-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>}
    </div>
  );
}

/** Horizontal strip of ordered product photos with quantity badges. */
export function OrderThumbs({ items, size = "md" }: { items: { productId: string; title: string; quantity: number }[]; size?: "sm" | "md" }) {
  const products = useProductsById(items.map((i) => i.productId));
  const box = size === "sm" ? "size-12" : "size-14 sm:size-16";
  return (
    <ul className="no-scrollbar flex gap-2 overflow-x-auto py-1">
      {items.map((i) => {
        const img = products[i.productId]?.images?.[0];
        return (
          <li key={i.productId} className={cn("relative shrink-0 rounded-xl border bg-muted", box)} title={i.title}>
            {img ? <img src={img} alt={i.title} loading="lazy" decoding="async" className="size-full rounded-xl object-cover" /> : <Package className="m-auto mt-[30%] size-5 text-muted-foreground" />}
            {i.quantity > 1 && <span className="absolute -top-1.5 -start-1.5 grid min-w-5 place-items-center rounded-full bg-navy px-1 text-[10px] font-bold leading-5 text-navy-foreground ring-2 ring-card">×{faNum(i.quantity)}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** One summary box: label on the right, value / badge on the left (RTL). */
export function InfoBox({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-800/40">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm font-bold">{children}</dd>
    </div>
  );
}

/** Newest / oldest sort — the only list control left on the orders and transactions tabs. */
export function SortSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="sr-only">مرتب‌سازی</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring">
        <option value="newest">جدیدترین</option>
        <option value="oldest">قدیمی‌ترین</option>
      </select>
    </label>
  );
}

export function OrderCard({ o, compact }: { o: any; compact?: boolean }) {
  const items: { productId: string; title: string; quantity: number }[] = o.items ?? [];
  return (
    <article dir="rtl" className={cn(cardSurface, "mb-4 p-4 hover:shadow-md sm:p-5")}>
      {/* Top: order number + date (right) · status pills (left) */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-black">سفارش <span className="text-gold">#{faDigits(o.id)}</span></p>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><CalendarDays className="size-3.5 shrink-0" />{jdate(o.createdAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge s={o.status} label={ORDER_LABEL[o.status] ?? o.status} />
          <StatusBadge s={o.paymentStatus} label={PAY_LABEL[o.paymentStatus] ?? o.paymentStatus} />
        </div>
      </header>

      {/* Middle: products, shipping method, tracking code */}
      {!!items.length && (
        <div className="mt-3">
          <OrderThumbs items={items} size={compact ? "sm" : "md"} />
          <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-muted-foreground">{items.map((i) => i.title).join("، ")}</p>
        </div>
      )}
      <dl className="mt-3 grid grid-cols-1 gap-2 rounded-xl bg-slate-50/70 p-3 text-sm dark:bg-slate-800/40 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-1.5 text-muted-foreground"><Truck className="size-3.5 shrink-0 text-gold" />روش ارسال</dt><dd className="font-medium">{o.shippingType === "express" ? "ارسال پیشتاز" : "ارسال عادی"}</dd></div>
        <div className="flex items-center justify-between gap-2"><dt className="text-muted-foreground">کد رهگیری</dt><dd className="font-medium"><bdi>{o.refId ? faDigits(o.refId) : "پس از پرداخت"}</bdi></dd></div>
      </dl>

      {/* Bottom: total + invoice */}
      <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div>
          <p className="text-xs text-muted-foreground">مبلغ کل</p>
          <p className="text-lg font-black text-gold">{price(o.finalAmount)}</p>
        </div>
        <Button asChild variant="outline" className="min-h-[44px] w-full rounded-xl sm:w-auto">
          <Link to="/dashboard/orders/$id" params={{ id: String(o.id) }}>مشاهده جزئیات و فاکتور <ChevronLeft /></Link>
        </Button>
      </footer>
    </article>
  );
}

export function TransactionCard({ p }: { p: any }) {
  const cells: [string, ReactNode][] = [
    ["مبلغ", <b key="a" className="text-gold">{price(p.amount)}</b>],
    ["درگاه", <span key="g">{statusLabel(p.gateway)}</span>],
    ["کد رهگیری", <bdi key="r">{p.refId ? faDigits(p.refId) : "—"}</bdi>],
    ["تاریخ ثبت و پرداخت", <span key="d" className="block leading-6"><span className="text-muted-foreground">ثبت:</span> {jdate(p.createdAt)}<br /><span className="text-muted-foreground">پرداخت:</span> {jdate(p.paidAt)}</span>],
  ];
  return (
    <article dir="rtl" className={cn(cardSurface, "mb-3.5 p-4 sm:p-5")}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-black">تراکنش <span className="text-gold">#{faDigits(p.id)}</span></p>
          {p.Order
            ? <Link to="/dashboard/orders/$id" params={{ id: String(p.Order.id) }} className="mt-1 inline-flex min-h-[32px] items-center gap-1 text-sm text-gold">سفارش #{faDigits(p.Order.id)} <ChevronLeft className="size-3.5" /></Link>
            : <p className="mt-1 text-sm text-muted-foreground">سفارش: —</p>}
        </div>
        <StatusBadge s={p.status} />
      </header>
      <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-slate-50/70 p-3 text-sm dark:bg-slate-800/40 lg:grid-cols-4">
        {cells.map(([k, v], i) => (
          <div key={k} className={cn("min-w-0", i === 3 && "col-span-2 lg:col-span-1")}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="mt-0.5 font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      {p.authority && <p className="mt-2.5 truncate text-[11px] text-muted-foreground">شناسه درگاه (Authority): <bdi dir="ltr" className="font-mono">{p.authority}</bdi></p>}
    </article>
  );
}

/** Password field with a show/hide eye button. */
function PasswordInput({ value, onChange, autoComplete, placeholder }: { value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input type={show ? "text" : "password"} autoComplete={autoComplete} placeholder={placeholder} className={cn(fieldCls, "pl-11")} value={value} onChange={(e) => onChange(e.target.value)} dir="ltr" maxLength={30} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "پنهان کردن رمز" : "نمایش رمز"} className="absolute left-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground">
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

const STRENGTH_LABEL = ["", "ضعیف", "متوسط", "خوب", "قوی"];
const STRENGTH_BAR = ["", "bg-danger", "bg-warning", "bg-success/70", "bg-success"];
const STRENGTH_TEXT = ["", "text-danger", "text-warning", "text-success", "text-success"];

function passwordStrength(pw: string) {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[a-zA-Z]/.test(pw) && /\d/.test(pw)) s++;
  if (/[^a-zA-Z0-9]/.test(pw) || (/[a-z]/.test(pw) && /[A-Z]/.test(pw))) s++;
  return Math.max(1, s);
}

/** Four-bar strength meter + the one rule the server enforces (6-30 characters). */
function StrengthMeter({ pw }: { pw: string }) {
  const score = passwordStrength(pw);
  return (
    <div className="mt-1 space-y-1.5" aria-live="polite">
      <div className="flex gap-1.5">
        {[1, 2, 3, 4].map((n) => <span key={n} className={cn("h-1.5 flex-1 rounded-full bg-muted transition-colors", n <= score && STRENGTH_BAR[score])} />)}
      </div>
      <p className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{pw ? <>قدرت رمز: <b className={STRENGTH_TEXT[score]}>{STRENGTH_LABEL[score]}</b></> : "حداقل ۶ کاراکتر؛ ترکیب حروف و عدد امن‌تر است."}</span>
        {pw && pw.length < 6 && <span className="text-danger">{faNum(6 - pw.length)} کاراکتر دیگر</span>}
      </p>
    </div>
  );
}

/**
 * Security page. Two modes, picked from `user.hasPassword`:
 *  - no password yet (signed up / logged in with an SMS code): "set a password" - no current password needed
 *  - has a password: "change password" - current + new
 */
export function PasswordCard() {
  const { user, refresh } = useAuth();
  const hasPw = user?.hasPassword !== false;
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [rep, setRep] = useState("");
  const [busy, setBusy] = useState(false);

  const mismatch = !!rep && rep !== pw;
  const valid = pw.length >= 6 && pw.length <= 30 && pw === rep && (!hasPw || (!!cur && cur !== pw));

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (hasPw && !cur) { toast.error("رمز عبور فعلی را وارد کنید."); return; }
    if (pw.length < 6 || pw.length > 30) { toast.error("رمز عبور باید بین ۶ تا ۳۰ کاراکتر باشد."); return; }
    if (pw !== rep) { toast.error("رمز عبور و تکرار آن یکسان نیستند."); return; }
    if (hasPw && cur === pw) { toast.error("رمز جدید باید با رمز فعلی متفاوت باشد."); return; }
    setBusy(true);
    try {
      const r = await api<{ token: string }>("PATCH", "/api/users/change-password", { body: { ...(hasPw ? { currentPassword: cur } : {}), newPassword: pw } });
      if (r.data?.token) setToken(r.data.token);
      setCur(""); setPw(""); setRep("");
      toast.success(hasPw ? (r.message || "رمز عبور تغییر کرد") : "رمز عبور شما تعیین شد. از این پس می‌توانید با شماره موبایل و رمز هم وارد شوید.");
      refresh();
    } catch (err) { toastErr(err); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      {/* Status: tells the user which situation they are in */}
      <div className={cn("flex items-start gap-3 rounded-2xl border p-4 sm:p-5", hasPw ? "border-success/30 bg-success/5" : "border-warning/40 bg-warning/10")}>
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", hasPw ? "bg-success/15 text-success" : "bg-warning/20 text-warning")}>{hasPw ? <ShieldCheck className="size-6" /> : <ShieldAlert className="size-6" />}</span>
        <div className="min-w-0">
          <p className="font-bold">{hasPw ? "حساب شما رمز عبور دارد" : "هنوز رمز عبور ندارید"}</p>
          <p className="mt-1 text-sm leading-7 text-muted-foreground">
            {hasPw
              ? "می‌توانید با شماره موبایل و رمز عبور، یا با کد پیامکی وارد شوید."
              : "تا الان فقط با کد پیامکی وارد می‌شدید. با تعیین رمز عبور، دفعه‌های بعد بدون منتظر ماندن برای پیامک هم می‌توانید وارد شوید."}
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold"><KeyRound className="size-5 text-gold" /> {hasPw ? "تغییر رمز عبور" : "تعیین رمز عبور"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{hasPw ? "برای تغییر، اول رمز فعلی‌تان را وارد کنید." : "یک رمز عبور انتخاب کنید و برای اطمینان یک بار دیگر آن را بنویسید."}</p>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          {hasPw && (
            <div className="md:col-span-2">
              <FieldLabel label="رمز عبور فعلی"><PasswordInput value={cur} onChange={setCur} autoComplete="current-password" /></FieldLabel>
            </div>
          )}
          <FieldLabel label={hasPw ? "رمز عبور جدید" : "رمز عبور"}>
            <PasswordInput value={pw} onChange={setPw} autoComplete="new-password" />
            <StrengthMeter pw={pw} />
          </FieldLabel>
          <FieldLabel label="تکرار رمز عبور" error={mismatch ? "رمزها یکسان نیستند." : undefined} hint={rep && !mismatch ? "یکسان است ✓" : undefined}>
            <PasswordInput value={rep} onChange={setRep} autoComplete="new-password" />
          </FieldLabel>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {hasPw
            ? <p className="text-xs leading-6 text-muted-foreground sm:max-w-sm">بعد از تغییر رمز، از بقیه دستگاه‌هایتان خارج می‌شوید. در همین دستگاه نیازی به ورود دوباره نیست.</p>
            : <span />}
          <Button type="submit" variant="gold" className="min-h-[44px] w-full rounded-xl sm:w-auto" disabled={busy || !valid}><ShieldCheck /> {hasPw ? "تغییر رمز عبور" : "ثبت رمز عبور"}</Button>
        </div>
      </form>
    </div>
  );
}

export function AddressCard({ a, onEdit, onDelete, onDefault }: { a: SavedAddress; onEdit?: () => void; onDelete?: () => void; onDefault?: () => void }) {
  const place = [a.province, a.city].filter(Boolean).join("، ");
  const rows: [ReactNode, string, string][] = [
    [<UserIcon key="u" />, "گیرنده", a.recipient],
    [<Phone key="p" />, "شماره تماس", faDigits(a.phone)],
    [<Mail key="m" />, "کد پستی", faDigits(a.postalCode)],
  ];
  return (
    <article className={cn("flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card sm:p-5", a.isDefault && "border-gold/60 ring-1 ring-gold/30")}>
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-bold"><MapPin className="size-4 shrink-0 text-gold" /><span className="truncate">{a.title || place || "آدرس"}</span></p>
          {place && <p className="mt-0.5 truncate text-xs text-muted-foreground">{place}</p>}
        </div>
        {a.isDefault && <Pill t="gold">آدرس پیش‌فرض</Pill>}
      </header>
      <p className="break-words text-sm leading-7">{a.address || "—"}</p>
      <dl className="grid gap-1.5 text-sm">
        {rows.map(([icon, k, v]) => (
          <div key={k} className="flex min-w-0 items-center gap-2 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
            {icon}<dt className="shrink-0 text-muted-foreground">{k}:</dt><dd className="truncate font-medium">{v || "—"}</dd>
          </div>
        ))}
      </dl>
      {(onEdit || onDelete || onDefault) && (
        <footer className="mt-auto flex flex-wrap gap-2 border-t pt-3">
          {onEdit && <Button variant="outline" size="sm" className="min-h-[40px] rounded-xl" onClick={onEdit}><Pencil /> ویرایش</Button>}
          {onDelete && <Button variant="outline" size="sm" className="min-h-[40px] rounded-xl text-danger hover:text-danger" onClick={onDelete}><Trash2 /> حذف</Button>}
          {onDefault && !a.isDefault && <Button variant="ghost" size="sm" className="min-h-[40px] rounded-xl text-gold" onClick={onDefault}><Star /> تنظیم به عنوان پیش‌فرض</Button>}
        </footer>
      )}
    </article>
  );
}

export function AddressDialog({ open, onOpenChange, initial, onSave, busy }: { open: boolean; onOpenChange: (o: boolean) => void; initial: SavedAddress | null; onSave: (a: SavedAddress) => void; busy?: boolean }) {
  const [f, setF] = useState<SavedAddress>(initial ?? blankAddress());
  const map = useMapAddress();
  const [zoom, setZoom] = useState<number>();
  const [showMap, setShowMap] = useState(false);
  useEffect(() => { if (open) setShowMap(false); }, [open]);
  useEffect(() => { if (open) setF(initial ? { ...initial, province: findProvince(initial.province)?.name ?? initial.province } : blankAddress()); }, [open, initial]);
  /** Move the pin, then fill province, city and address from that point. */
  const pickPoint = async (latitude: number, longitude: number) => {
    setF((x) => ({ ...x, latitude, longitude }));
    const r = await map.lookup(latitude, longitude);
    if (r === undefined) return;
    if (!r) { toast.error(map.failMessage()); return; }
    setF((x) => ({ ...x, province: r.province ?? x.province, city: r.city ?? (r.province && r.province !== x.province ? "" : x.city), address: r.address ?? x.address }));
    toast.success(fillMessage(r));
  };
  /** The user picked a province / city from the lists: move the pin and map there (the address text stays as typed). */
  const pickArea = async (province: string, city: string) => {
    const pt = await map.locateArea(province, city);
    if (!pt) return;
    setF((x) => ({ ...x, latitude: pt.lat, longitude: pt.lng }));
    setZoom(pt.zoom);
  };
  const text = (k: keyof SavedAddress, digits = false) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((x) => ({ ...x, [k]: digits ? toEnDigits(e.target.value).replace(/[^\d+]/g, "") : e.target.value }));
  const submit = () => {
    const errs: string[] = [];
    if (!f.address.trim()) errs.push("آدرس کامل را وارد کنید.");
    if (f.address.length > 500) errs.push("آدرس حداکثر ۵۰۰ کاراکتر است.");
    if (f.province.length > 100 || f.city.length > 100) errs.push("استان و شهر حداکثر ۱۰۰ کاراکتر هستند.");
    if (f.postalCode && !/^\d{10}$/.test(f.postalCode)) errs.push("کد پستی باید ۱۰ رقم باشد.");
    const phone = f.phone ? normalizePhone(f.phone) : "";
    if (phone && !/^09\d{9}$/.test(phone)) errs.push("شماره تماس باید به شکل ۰۹۱۲۱۲۳۴۵۶۷ باشد.");
    if (errs.length) { errs.forEach((m) => toast.error(m)); return; }
    onSave({ ...f, phone, title: f.title.trim(), recipient: f.recipient.trim(), address: f.address.trim() });
  };
  const locate = () => navigator.geolocation?.getCurrentPosition(
    (p) => void pickPoint(+p.coords.latitude.toFixed(6), +p.coords.longitude.toFixed(6)),
    () => toast.error("دسترسی به موقعیت امکان‌پذیر نیست"),
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" closeClassName="z-10 rounded-full border bg-background p-1.5 opacity-100 shadow-sm" className="max-w-2xl gap-0 overflow-hidden p-0">
        <div className="max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="mb-4">
          <DialogTitle>{initial ? "ویرایش آدرس" : "افزودن آدرس جدید"}</DialogTitle>
          <DialogDescription>جزئیات آدرس را تکمیل کنید. در صورت تمایل می‌توانید موقعیت را روی نقشه هم علامت بزنید.</DialogDescription>
        </DialogHeader>
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <FieldLabel label="عنوان آدرس"><Input className={fieldCls} value={f.title} onChange={text("title")} placeholder="مثلا خانه، محل کار" maxLength={50} /></FieldLabel>
          <FieldLabel label="نام گیرنده"><Input className={fieldCls} value={f.recipient} onChange={text("recipient")} maxLength={100} /></FieldLabel>
          <FieldLabel label="شماره تماس گیرنده"><Input className={fieldCls} value={faDigits(f.phone)} onChange={text("phone", true)} inputMode="tel" placeholder="۰۹۱۲۱۲۳۴۵۶۷" maxLength={14} /></FieldLabel>
          <FieldLabel label="کد پستی (۱۰ رقم)"><Input className={fieldCls} value={faDigits(f.postalCode)} onChange={(e) => setF({ ...f, postalCode: toEnDigits(e.target.value).replace(/\D/g, "").slice(0, 10) })} inputMode="numeric" /></FieldLabel>
          <ProvinceCitySelects idPrefix="addr" required={false} className="h-11 rounded-2xl" province={f.province} city={f.city} onChange={({ province, city }) => { setF((x) => ({ ...x, province, city })); void pickArea(province, city); }} />
          <div className="sm:col-span-2"><FieldLabel label="آدرس کامل *" hint={`${faNum(f.address.length)}/۵۰۰`}><Textarea autoComplete="off" className="rounded-xl text-right" value={f.address} onChange={text("address")} rows={3} maxLength={500} /></FieldLabel></div>
          <div className="min-w-0 sm:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" className="min-h-[40px] rounded-xl" onClick={() => setShowMap((v) => !v)} aria-expanded={showMap}>
                <MapPin /> {showMap ? "بستن نقشه" : "علامت‌گذاری روی نقشه"}
              </Button>
              <span className="text-xs text-muted-foreground">(اختیاری)</span>
            </div>
            {showMap && (
              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground" aria-live="polite">{map.pending ? "در حال پیدا کردن آدرس از روی نقشه…" : "روی نقشه کلیک کنید تا استان، شهر و آدرس به‌صورت خودکار پر شوند (کد پستی را خودتان وارد کنید)."}</p>
                  <Button type="button" variant="outline" size="sm" className="shrink-0 rounded-xl" onClick={locate}><LocateFixed /> موقعیت فعلی من</Button>
                </div>
                <div className="overflow-hidden rounded-xl"><LazyMap lat={f.latitude} lng={f.longitude} zoom={zoom} onChange={pickPoint} /></div>
                <p className="mt-1.5 text-xs text-muted-foreground">مختصات: {faNum(Number(f.latitude.toFixed(5)))}، {faNum(Number(f.longitude.toFixed(5)))}</p>
              </div>
            )}
          </div>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm sm:col-span-2">
            <Checkbox checked={f.isDefault} onCheckedChange={(v) => setF({ ...f, isDefault: v === true })} /> تنظیم به عنوان آدرس پیش‌فرض
          </label>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" className="min-h-[44px] rounded-xl" onClick={() => onOpenChange(false)}>انصراف</Button>
          <Button variant="gold" className="min-h-[44px] rounded-xl" disabled={busy} onClick={submit}>ذخیره آدرس</Button>
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

