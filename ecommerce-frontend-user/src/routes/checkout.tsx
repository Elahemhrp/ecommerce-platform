import { createFileRoute, Link } from "@tanstack/react-router";
import { seoHead, titles } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, CreditCard, ExternalLink, MapPin } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CartItems, CartSummary, DiscountBox } from "@/components/shop/CartContents";
import { LazyMap } from "@/components/shop/LazyMap";
import { OrderReceipt } from "@/components/shop/OrderReceipt";
import { FieldLabel, Panel, invalidCls } from "@/components/shop/bits";
import { ProvinceCitySelects } from "@/components/shop/GeoFields";
import { SavedAddressPicker } from "@/components/shop/SavedAddressPicker";
import { useAddressBook } from "@/lib/account";
import { addressToCheckout, blankAddress, defaultAddress, upsertAddress, type SavedAddress } from "@/lib/address-book";
import { api } from "@/lib/api";
import { SHIPPING_FIELD_ORDER, digitsOnly, validateShipping, type ShippingErrors, type ShippingField, type ShippingForm } from "@/lib/checkout-rules";
import { faDigits, faNum, price, toEnDigits } from "@/lib/format";
import { fillMessage, useMapAddress } from "@/lib/geocode";
import { findProvince } from "@/lib/iran-geo";
import { toastErr, useAuth, useCart, type User } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checkout")({
  head: () => seoHead({
    title: titles.page("تکمیل خرید"),
    description: "انتخاب روش ارسال، ثبت آدرس و پرداخت آنلاین سفارش.",
    path: "/checkout",
    noindex: true,
  }),
  component: Checkout,
});

const SHIP = { normal: { label: "ارسال عادی", desc: "۳ تا ۵ روز کاری", cost: 35000 }, express: { label: "ارسال پیشتاز", desc: "۱ تا ۲ روز کاری", cost: 75000 } };

type Step = 1 | 2 | 3;
const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: "اطلاعات ارسال" },
  { n: 2, label: "بررسی سبد خرید" },
  { n: 3, label: "پرداخت و ثبت سفارش" },
];

/** Progress bar on top of the page. Finished and current steps turn gold; a finished step can be tapped to go back. */
function CheckoutSteps({ current, onGo }: { current: Step; onGo: (s: Step) => void }) {
  return (
    <ol className="mx-auto flex w-full max-w-3xl items-center gap-1.5 sm:gap-3" aria-label="مراحل خرید">
      {STEPS.map((s, i) => {
        const done = current > s.n;
        const active = current === s.n;
        const on = done || active;
        const inner = (
          <>
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold transition sm:size-8 sm:text-sm", on ? "border-gold bg-gold text-gold-foreground" : "border-border text-muted-foreground")}>
              {done ? <Check className="size-4" /> : faNum(s.n)}
            </span>
            <span className={cn("text-[11px] font-bold leading-4 sm:whitespace-nowrap sm:text-sm", on ? "text-gold" : "text-muted-foreground")}>{s.label}</span>
          </>
        );
        return (
          <li key={s.n} className={cn("flex items-center gap-1.5 sm:gap-3", i < STEPS.length - 1 && "flex-1")} aria-current={active ? "step" : undefined}>
            {done
              ? <button type="button" onClick={() => onGo(s.n)} className="flex items-center gap-1.5 sm:gap-2">{inner}</button>
              : <div className="flex items-center gap-1.5 sm:gap-2">{inner}</div>}
            {i < STEPS.length - 1 && <span className={cn("h-0.5 min-w-3 flex-1 rounded-full transition", done ? "bg-gold" : "bg-border")} />}
          </li>
        );
      })}
    </ol>
  );
}

function Checkout() {
  const { user, loading: authLoading } = useAuth();
  const { cart } = useCart();
  const profile = useQuery({ queryKey: ["profile"], enabled: !!user, queryFn: async () => (await api<User>("GET", "/api/users/profile")).data! });
  const [step, setStep] = useState<Step>(1);
  const [f, setF] = useState({
    shippingType: "normal" as "normal" | "express", firstName: "", lastName: "", province: "", city: "", address: "", postalCode: "",
    recipientPhone: "", note: "", latitude: 35.6892, longitude: 51.389,
  });
  const book = useAddressBook(user);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saveNew, setSaveNew] = useState(false);
  const initDone = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<ShippingErrors>({});
  const map = useMapAddress();
  const [zoom, setZoom] = useState<number>();
  // نقشه اختیاری است: فقط با کلیک کاربر نشان داده می‌شود و فقط اگر نقطه‌ای مشخص شده باشد مختصات ارسال می‌شود
  const [showMap, setShowMap] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [result, setResult] = useState<{ orderId: number; finalAmount: number; shippingCost: number; estimatedDelivery: string; paymentUrl: string; recipient: string; address: string } | null>(null);

  useEffect(() => {
    const u = profile.data; if (!u || !book.ready || initDone.current) return;
    initDone.current = true;
    const l = u.location;
    if (l?.coordinates?.length === 2) setHasPin(true);
    setF((x) => ({
      ...x,
      firstName: u.firstName || "", lastName: u.lastName || "",
      province: findProvince(l?.province)?.name ?? (l?.province || ""), city: l?.city || "",
      address: l?.address || u.address || "", postalCode: l?.postalCode || "",
      recipientPhone: x.recipientPhone || digitsOnly(u.phoneNumber || "", 11),
      longitude: l?.coordinates?.[0] ?? x.longitude, latitude: l?.coordinates?.[1] ?? x.latitude,
    }));
    // The default saved address is pre-selected, so the form starts filled.
    const def = defaultAddress(book.list);
    if (def) { setF((x) => ({ ...x, ...addressToCheckout(def, x) })); setHasPin(true); setSelectedId(def.id); }
  }, [profile.data, book.ready, book.list]);

  if (authLoading) return <div className="mx-auto max-w-xl px-4 py-16" aria-busy="true"><div className="h-40 animate-pulse rounded-2xl bg-muted" /></div>;
  if (!user) return <div className="mx-auto max-w-xl px-4 py-16 text-center">برای ادامه خرید <Link to="/login" search={{ redirect: "/checkout" }} className="text-gold">وارد شوید</Link>. کالاهای سبد شما حفظ می‌شود.</div>;

  const clearErr = (...keys: ShippingField[]) => setErrors((e) => { const n = { ...e }; keys.forEach((k) => delete n[k]); return n; });
  const set = (k: ShippingField) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const v = e.target.value;
    const next = k === "postalCode" ? digitsOnly(v, 10) : k === "recipientPhone" ? digitsOnly(v, 11) : v;
    setF((x) => ({ ...x, [k]: next }));
    clearErr(k);
  };
  const ship = SHIP[f.shippingType];

  /** A saved-address card was clicked: fill the whole address form from it. */
  const pickSaved = (a: SavedAddress) => {
    setF((x) => ({ ...x, ...addressToCheckout(a, x) }));
    setHasPin(true);
    setZoom(undefined);
    setSelectedId(a.id);
    setErrors({});
  };
  /** «آدرس جدید»: clear the address part of the form (name and phone stay). */
  const newAddress = () => {
    setSelectedId(null);
    setHasPin(false);
    setF((x) => ({ ...x, province: "", city: "", address: "", postalCode: "" }));
    setErrors({});
    document.getElementById("co-postalCode")?.focus();
  };

  /** The user dropped the pin: move it, then fill province, city and address from that point. */
  const pickOnMap = async (latitude: number, longitude: number) => {
    setF((x) => ({ ...x, latitude, longitude }));
    setHasPin(true);
    const r = await map.lookup(latitude, longitude);
    if (r === undefined) return; // a newer pick replaced this one
    if (!r) { toast.error(map.failMessage()); return; }
    setF((x) => ({
      ...x,
      province: r.province ?? x.province,
      city: r.city ?? (r.province && r.province !== x.province ? "" : x.city),
      address: r.address ?? x.address,
    }));
    clearErr("province", "city", ...(r.address ? (["address"] as const) : []));
    toast.success(fillMessage(r));
  };

  /** The user picked a province / city from the lists: move the pin and map there (the address text stays as typed). */
  const pickArea = async (province: string, city: string) => {
    const pt = await map.locateArea(province, city);
    if (!pt) return;
    setF((x) => ({ ...x, latitude: pt.lat, longitude: pt.lng }));
    setZoom(pt.zoom);
  };

  const goTo = (n: Step) => { setStep(n); window.scrollTo({ top: 0, behavior: "smooth" }); };

  /** Step 1 → step 2: only moves on when every shipping field is valid. */
  const goToReview = () => {
    const errs = validateShipping(f);
    setErrors(errs);
    const first = SHIPPING_FIELD_ORDER.find((k) => errs[k]);
    if (first) {
      toast.error("لطفا فیلدهای مشخص‌شده را کامل کنید.");
      document.getElementById(`co-${first}`)?.focus();
      return;
    }
    goTo(2);
  };

  const submit = async () => {
    const errs = validateShipping(f);
    if (Object.keys(errs).length) { setErrors(errs); goTo(1); toast.error("لطفا فیلدهای مشخص‌شده را کامل کنید."); return; }
    setBusy(true);
    try {
      const body: Record<string, unknown> = { shippingType: f.shippingType };
      if (hasPin) { body["latitude"] = f.latitude; body["longitude"] = f.longitude; }
      for (const k of SHIPPING_FIELD_ORDER) body[k] = f[k].trim();
      body["recipientPhone"] = toEnDigits(f.recipientPhone).trim();
      const note = (f.note ?? "").trim();
      if (note) body["note"] = note;
      const r = await api<any>("POST", "/api/orders/checkout", { body });
      const recipient = [f.firstName, f.lastName].map((x) => x.trim()).filter(Boolean).join(" ");
      const address = shortAddress(f);
      setResult({ ...r.data, recipient, address });
      if (!selectedId && saveNew) {
        const addr: SavedAddress = { ...blankAddress(), title: f.city.trim(), recipient, phone: toEnDigits(f.recipientPhone).trim(), province: f.province, city: f.city, address: f.address.trim(), postalCode: f.postalCode.trim(), latitude: f.latitude, longitude: f.longitude };
        const next = upsertAddress(book.list, addr);
        book.save(next).catch((e) => toastErr(e));
        setSaveNew(false);
      }
    } catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  const authority = result?.paymentUrl.split("/").pop() ?? "";

  return (
    <div dir="rtl" className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 text-right sm:py-8">
      <h1 className="sr-only">تکمیل خرید</h1>
      <CheckoutSteps current={step} onGo={goTo} />

      {step === 1 && (
        <>
          <Panel title="روش ارسال">
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(SHIP) as (keyof typeof SHIP)[]).map((k) => (
                <button key={k} type="button" onClick={() => setF({ ...f, shippingType: k })} className={cn("rounded-xl border-2 p-4 text-start transition", f.shippingType === k ? "border-gold bg-gold/5" : "hover:border-gold/40")}>
                  <p className="font-bold">{SHIP[k].label}</p>
                  <p className="text-sm text-muted-foreground">{SHIP[k].desc} — {price(SHIP[k].cost)}</p>
                </button>
              ))}
            </div>
          </Panel>

          {book.list.length > 0 && (
            <Panel title="آدرس‌های ذخیره‌شده" action={<Link to="/dashboard/location" className="text-sm font-bold text-gold hover:underline">مدیریت آدرس‌ها</Link>}>
              <SavedAddressPicker list={book.list} selectedId={selectedId} onPick={pickSaved} onNew={newAddress} />
            </Panel>
          )}

          <Panel title="اطلاعات گیرنده و آدرس">
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldLabel label="نام *" error={errors.firstName}><Input id="co-firstName" value={f.firstName} onChange={set("firstName")} maxLength={50} aria-invalid={!!errors.firstName} className={invalidCls(errors.firstName)} autoComplete="given-name" /></FieldLabel>
              <FieldLabel label="نام خانوادگی *" error={errors.lastName}><Input id="co-lastName" value={f.lastName} onChange={set("lastName")} maxLength={50} aria-invalid={!!errors.lastName} className={invalidCls(errors.lastName)} autoComplete="family-name" /></FieldLabel>
              <FieldLabel label="شماره تماس گیرنده *" hint="شماره موبایلی که پیک برای هماهنگی با آن تماس می‌گیرد" error={errors.recipientPhone}>
                <Input id="co-recipientPhone" value={f.recipientPhone} onChange={set("recipientPhone")} inputMode="tel" dir="ltr" maxLength={11} placeholder="09123456789" aria-invalid={!!errors.recipientPhone} className={invalidCls(errors.recipientPhone)} autoComplete="tel" />
              </FieldLabel>
              <FieldLabel label="کد پستی (۱۰ رقم) *" error={errors.postalCode}>
                <Input id="co-postalCode" value={f.postalCode} onChange={set("postalCode")} inputMode="numeric" dir="ltr" maxLength={10} aria-invalid={!!errors.postalCode} className={invalidCls(errors.postalCode)} autoComplete="postal-code" />
              </FieldLabel>
              <ProvinceCitySelects
                idPrefix="co" province={f.province} city={f.city} errors={errors}
                onChange={({ province, city }) => { setF((x) => ({ ...x, province, city })); clearErr("province", "city"); void pickArea(province, city); }}
              />
              <div className="sm:col-span-2"><FieldLabel label="آدرس کامل *" error={errors.address}><Textarea id="co-address" value={f.address} onChange={set("address")} rows={2} maxLength={500} aria-invalid={!!errors.address} className={invalidCls(errors.address)} autoComplete="off" /></FieldLabel></div>
              <div className="sm:col-span-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" size="sm" className="min-h-[40px] rounded-xl" onClick={() => setShowMap((v) => !v)} aria-expanded={showMap}>
                    <MapPin /> {showMap ? "بستن نقشه" : "علامت‌گذاری روی نقشه"}
                  </Button>
                  <span className="text-xs text-muted-foreground">(اختیاری)</span>
                </div>
                {showMap && (
                  <div className="mt-3">
                    <p className="mb-2 text-xs text-muted-foreground" aria-live="polite">
                      {map.pending ? "در حال پیدا کردن آدرس از روی نقشه…" : "روی نقشه کلیک کنید تا استان، شهر و آدرس به‌صورت خودکار پر شوند (کد پستی را خودتان وارد کنید)."}
                    </p>
                    <div className="overflow-hidden rounded-2xl"><LazyMap lat={f.latitude} lng={f.longitude} zoom={zoom} onChange={pickOnMap} /></div>
                  </div>
                )}
              </div>
              {!selectedId && (
                <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm sm:col-span-2">
                  <Checkbox checked={saveNew} onCheckedChange={(v) => setSaveNew(v === true)} /> ذخیره این آدرس در آدرس‌های من
                </label>
              )}
              <div className="sm:col-span-2">
                <FieldLabel label="توضیحات اختیاری" hint="مثلا ساعت مناسب تحویل یا نکته‌ای برای پیک">
                  <Textarea id="co-note" value={f.note} onChange={set("note")} rows={2} maxLength={500} autoComplete="off" />
                </FieldLabel>
              </div>
            </div>
          </Panel>

          {cart.items.length > 0 && (
            <Button variant="gold" size="lg" className="w-full rounded-xl" onClick={goToReview}>
              ادامه فرآیند خرید <ChevronLeft />
            </Button>
          )}
        </>
      )}

      {step === 2 && (
        <>
          <Panel title="بررسی سبد خرید">
            <CartItems />
          </Panel>
          {cart.items.length > 0 && (
            <>
              <Panel title="کد تخفیف"><DiscountBox /></Panel>
              <Panel title="جمع سبد خرید"><CartSummary /></Panel>
            </>
          )}
          <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
            <Button type="button" variant="outline" size="lg" className="rounded-xl" onClick={() => goTo(1)}>بازگشت به اطلاعات ارسال</Button>
            {cart.items.length > 0 && (
              <Button variant="gold" size="lg" className="rounded-xl" onClick={() => goTo(3)}>
                ادامه و انتخاب پرداخت <ChevronLeft />
              </Button>
            )}
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <Panel>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <p className="text-sm text-muted-foreground">ارسال به آدرس</p>
                <p className="leading-7">{shortAddress(f)}{f.postalCode ? `، کد پستی ${faDigits(f.postalCode)}` : ""}</p>
                <p className="text-sm text-muted-foreground">
                  گیرنده: <span className="font-medium text-foreground">{[f.firstName, f.lastName].map((x) => x.trim()).filter(Boolean).join(" ")}</span>
                  {"، "}{faDigits(f.recipientPhone)} · {SHIP[f.shippingType].label}
                </p>
                {f.note.trim() && <p className="text-sm text-muted-foreground">توضیحات: {f.note.trim()}</p>}
              </div>
              <button type="button" onClick={() => goTo(1)} className="shrink-0 text-sm font-bold text-gold hover:underline">
                تغییر یا ویرایش آدرس
              </button>
            </div>
          </Panel>

          <Panel title="کالاهای سفارش" action={<button type="button" onClick={() => goTo(2)} className="text-sm font-bold text-gold hover:underline">ویرایش سبد</button>}>
            <ul className="divide-y">
              {cart.items.map((i) => (
                <li key={i.productId} className="flex items-center gap-3 py-2.5">
                  <img src={i.image ?? ""} alt={i.title} loading="lazy" decoding="async" className="size-14 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-medium">{i.title}</p>
                    <p className="text-xs text-muted-foreground">{faNum(i.quantity)} عدد × {price(i.price)}</p>
                  </div>
                  <span className="shrink-0 text-sm font-bold">{price(i.itemTotal)}</span>
                </li>
              ))}
            </ul>
          </Panel>

          {cart.items.length > 0 && (
            <Panel title="فاکتور نهایی">
              <CartSummary shipping={ship.cost} />
              <Button variant="gold" size="lg" className="mt-4 w-full" disabled={busy} onClick={submit}><CreditCard /> ثبت سفارش و پرداخت</Button>
            </Panel>
          )}
          <Button type="button" variant="outline" size="lg" className="w-full rounded-xl sm:w-auto" onClick={() => goTo(2)}>بازگشت به سبد خرید</Button>
        </>
      )}

      <Dialog open={!!result} onOpenChange={(o) => !o && setResult(null)}>
        <DialogContent dir="rtl" closeClassName="z-10 rounded-full border bg-background p-1.5 opacity-100 shadow-sm" className="gap-0 overflow-hidden p-0 text-right sm:max-w-lg">
          <div className="max-h-[90vh] overflow-y-auto p-6">
          <DialogHeader className="gap-2 text-center sm:text-center">
            <DialogTitle className="text-xl font-black leading-9">جزئیات سفارش</DialogTitle>
            <DialogDescription className="leading-7">برای نهایی شدن سفارش، پرداخت را در درگاه زرین‌پال انجام دهید. موجودی کالاها تا ۳۰ دقیقه برای شما رزرو است.</DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-3">
            {result && <OrderReceipt r={{ orderId: result.orderId, finalAmount: result.finalAmount, shippingCost: result.shippingCost, estimatedDelivery: result.estimatedDelivery, recipient: result.recipient, address: result.address }} />}
          </div>
          <div className="mt-4 grid gap-2">
            <Button asChild variant="gold" size="lg" className="min-h-[48px] rounded-xl"><a href={result?.paymentUrl} target="_blank" rel="noreferrer"><ExternalLink /> ورود به درگاه زرین‌پال</a></Button>
          </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** «استان، شهر، آدرس» — the line shown in the "ارسال به آدرس" box. */
function shortAddress(f: Pick<ShippingForm, "province" | "city" | "address">) {
  return [f.province, f.city, f.address].map((x) => x.trim()).filter(Boolean).join("، ");
}
