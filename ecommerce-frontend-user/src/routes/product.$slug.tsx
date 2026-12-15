import { createFileRoute, Link, notFound, useNavigate, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Check, ChevronLeft, ChevronRight, Heart, Maximize2, Minus, Plus, RotateCcw, ShieldCheck, ShoppingCart, Trash2, Truck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Empty, Pagination, Panel, Pill, Skel, Stars, selectCls } from "@/components/shop/bits";
import { Breadcrumbs } from "@/components/shop/Breadcrumbs";
import { SupportFab } from "@/components/shop/MobileNav";
import { ProductCard, type Product } from "@/components/shop/ProductCard";
import { api } from "@/lib/api";
import { faNum, jdate, price, specValue } from "@/lib/format";
import { useWishlist } from "@/lib/account";
import { getSessionId, toastErr, toGuestProduct, useAuth, useCart } from "@/lib/hooks";
import { seoHead, titles } from "@/lib/seo";
import { productSeo } from "@/lib/seo-data";
import { publicGet } from "@/lib/ssr-fetch";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/product/$slug")({
  // Runs on the server for the first request, so the HTML already has the real title, description,
  // Open Graph image and Product JSON-LD (social previews and crawlers that do not run JavaScript need this).
  loader: async ({ params }) => {
    const prod = await publicGet<Product>(`/api/products/slug/${encodeURIComponent(params.slug)}`);
    if (prod.status === 404) throw notFound(); // real HTTP 404 instead of a soft-404 page
    const p = prod.data;
    if (!p) return { product: null, summary: null, options: null };
    // Product was renamed: the API still resolves the old slug, so redirect to the current address.
    if (p.slug && p.slug !== params.slug) throw redirect({ to: "/product/$slug", params: { slug: p.slug }, statusCode: 301 });
    const [summary, options] = await Promise.all([
      publicGet<any>(`/api/reviews/product/${p._id}/summary`),
      p.categoryId?._id ? publicGet<any[]>(`/api/options/category/${p.categoryId._id}`) : Promise.resolve({ status: 0, data: null }),
    ]);
    return { product: p, summary: summary.data, options: options.data };
  },
  head: ({ params, loaderData }) =>
    seoHead(
      loaderData?.product
        ? productSeo(loaderData.product, loaderData.summary, loaderData.options)
        : { title: titles.page("جزئیات و قیمت محصول"), description: "مشخصات فنی، قیمت، نظرات خریداران و امتیاز محصول در زرین‌شاپ.", path: `/product/${params.slug}`, type: "product" },
    ),
  component: ProductPage,
});

const track = (productId: string, action: string, extra: Record<string, unknown> = {}) =>
  api("POST", "/api/interactions", { body: { productId, action, ...extra } });

/** Swatch colours for common Persian colour names (variant chips). */
const SWATCH: Record<string, string> = {
  مشکی: "#111827", سفید: "#f8fafc", طلایی: "#d4a017", آبی: "#2563eb", قرمز: "#dc2626", سبز: "#16a34a", تیتانیوم: "#8b8a85",
  نقره‌ای: "#cbd5e1", خاکستری: "#6b7280", بنفش: "#7c3aed", صورتی: "#ec4899", سرمه‌ای: "#1e3a8a", کرم: "#f5e6c8",
};

function ProductPage() {
  const { slug } = Route.useParams();
  const { user } = useAuth();
  const { cart, add, update, remove } = useCart();
  const wishlist = useWishlist(user);
  const nav = useNavigate();
  const seed = Route.useLoaderData();
  const q = useQuery({ queryKey: ["product", slug], queryFn: async () => (await api<Product>("GET", `/api/products/slug/${slug}`)).data!, retry: false, ...(seed.product ? { initialData: seed.product } : {}) });
  const p = q.data;
  const [variant, setVariant] = useState<Record<string, string>>({});

  const opts = useQuery({
    queryKey: ["opts", p?.categoryId?._id], enabled: !!p?.categoryId?._id,
    queryFn: async () => (await api<any[]>("GET", `/api/options/category/${p!.categoryId!._id}`)).data ?? [],
  });

  const rsum = useQuery({ queryKey: ["rsum", p?._id], enabled: !!p?._id, queryFn: async () => (await api<any>("GET", `/api/reviews/product/${p!._id}/summary`)).data, ...(seed.summary && seed.product?._id === p?._id ? { initialData: seed.summary } : {}) });

  useEffect(() => { setVariant({}); }, [slug]);

  // view tracking + time spent
  const start = useRef(Date.now());
  useEffect(() => {
    if (!p || !user) return;
    start.current = Date.now();
    const sessionId = getSessionId();
    track(p._id, "view", { sessionId }).catch(() => {});
    return () => {
      const timeSpent = Math.min(86400, Math.round((Date.now() - start.current) / 1000));
      track(p._id, "view", { sessionId, timeSpent }).catch(() => {});
    };
  }, [p?._id, user?._id]);

  if (q.isLoading) return <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 md:grid-cols-2"><Skel className="aspect-square" /><Skel className="h-96" /></div>;
  if (!p) return <div className="mx-auto max-w-7xl px-4 py-16"><Empty title="محصول یافت نشد" /></div>;

  const out = p.stock <= 0;
  const needLogin = () => { nav({ to: "/login" }); };
  const addToCart = () => add.mutate({ productId: p._id, quantity: 1, product: toGuestProduct(p) });
  // Heart toggle: first click adds the product to the wishlist (heart turns orange), the next click removes it (back to outline).
  const inWish = wishlist.has(p._id);
  const wish = async () => {
    if (!user) { needLogin(); return; }
    if (wishlist.busy) return;
    try {
      if (inWish) {
        await wishlist.remove.mutateAsync(p._id);
        toast.success("از علاقه‌مندی‌ها حذف شد");
      } else {
        await wishlist.add.mutateAsync({ _id: p._id, title: p.title, slug: p.slug, price: p.price, images: p.images });
        toast.success("به علاقه‌مندی‌ها اضافه شد");
      }
    } catch (e) { toastErr(e); }
  };
  // The +/- stepper only exists once the product is in the cart: before that there is just the
  // "add to cart" button (adds one). After that the stepper edits the cart quantity itself.
  const inCart = cart.items.find((i) => i.productId === p._id)?.quantity ?? 0;
  const max = Math.max(1, Math.min(100, p.stock));
  const cartBusy = add.isPending || update.isPending || remove.isPending;
  const inc = () => update.mutate({ productId: p._id, quantity: Math.min(max, inCart + 1) });
  const dec = () => (inCart <= 1 ? remove.mutate(p._id) : update.mutate({ productId: p._id, quantity: inCart - 1 }));
  const stepperProps = { qty: inCart, inc, dec, trash: inCart === 1, incDisabled: inCart >= max, disabled: cartBusy };
  const meta = new Map((opts.data ?? []).map((o) => [o.key, o]));
  const unitOf = (key: string) => meta.get(key)?.unit;
  // Only specs that actually have a value; empty ones would render as blank rows.
  const specs = Object.entries(p.options ?? {})
    .filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0))
    .map(([key, value]) => ({ key, value, title: meta.get(key)?.title ?? key, guide: meta.get(key)?.guide }));
  const variants = Object.entries(p.options ?? {}).filter(([, v]) => Array.isArray(v) && v.length > 0) as [string, string[]][];

  const crumbs = [
    { label: "خانه", to: "/" },
    ...(p.categoryId ? [{ label: p.categoryId.title, to: "/category/$slug", params: { slug: p.categoryId.slug } }] : []),
    { label: p.title },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 text-right sm:py-6" dir="rtl">
      <Breadcrumbs items={crumbs} className="mb-4 text-muted-foreground" />
      <article className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-8">
        <Gallery images={p.images} title={p.title} onPick={() => { if (user) track(p._id, "click").catch(() => {}); }} />
        <div className="space-y-3.5">
          <h1 className="text-lg font-black leading-8 lg:text-xl">{p.title}</h1>
          <div className="flex flex-wrap gap-2">
            {out ? <Pill t="danger">ناموجود</Pill> : <Pill t="success">موجود در انبار · {faNum(p.stock)} عدد</Pill>}
            {p.tags?.map((t) => <Pill key={t} t="gold">{t}</Pill>)}
          </div>
          <p className="text-sm leading-7 text-muted-foreground">{p.description}</p>

          {variants.map(([key, values]) => {
            const label = meta.get(key)?.title ?? key;
            const sel = variant[key] ?? values[0];
            const isColor = /color|رنگ/i.test(key + label);
            return (
              <div key={key}>
                <p className="mb-2 text-sm"><span className="text-muted-foreground">{label}:</span> <b>{sel}</b></p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
                  {values.map((v) => (
                    <button key={v} role="radio" aria-checked={sel === v} onClick={() => setVariant({ ...variant, [key]: v })}
                      className={cn("flex items-center gap-2 rounded-full border-2 bg-card px-3 py-1.5 text-sm transition", sel === v ? "border-gold" : "border-border hover:border-gold/50")}>
                      {isColor && <span className="size-4 rounded-full border" style={{ background: SWATCH[v] ?? "var(--muted)" }} />}
                      {v}
                      {sel === v && <Check className="size-3.5 text-gold" />}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="rounded-2xl border bg-card px-4 py-4">
            <p className="text-xs text-muted-foreground">قیمت</p>
            <p className="text-xl font-black text-gold">{price(p.price)}</p>
            <div className="mt-3 hidden flex-wrap items-center gap-2.5 md:flex">
              {!out && inCart > 0 && <Stepper {...stepperProps} />}
              {out ? (
                <Button variant="gold" size="lg" className="flex-1" disabled><ShoppingCart /> ناموجود</Button>
              ) : inCart ? (
                <Button asChild variant="gold" size="lg" className="flex-1"><Link to="/cart"><ShoppingCart /> مشاهده سبد خرید</Link></Button>
              ) : (
                <Button variant="gold" size="lg" className="flex-1" disabled={add.isPending} onClick={addToCart}>
                  <ShoppingCart /> افزودن به سبد خرید
                </Button>
              )}
              <Button variant="outline" size="lg" onClick={wish} aria-pressed={inWish} className={cn(inWish && "border-gold/60 bg-gold/10 text-gold hover:bg-gold/15 hover:text-gold")}>
                <Heart className={cn("transition-colors", inWish && "fill-current text-gold")} /> {inWish ? "در علاقه‌مندی‌هاست" : "افزودن به علاقه‌مندی‌ها"}
              </Button>
            </div>
            {inCart > 0 && <p className="mt-2 hidden text-xs text-success md:block">{faNum(inCart)} عدد از این کالا در سبد خرید شماست.</p>}
            <ul className="mt-3 space-y-2 border-t pt-3 text-[13px]">
              <li className="flex items-center gap-2.5"><ShieldCheck className="size-5 shrink-0 text-success" /> گارانتی ۱۸ ماهه شرکتی و تضمین اصالت کالا</li>
              <li className="flex items-center gap-2.5"><Truck className="size-5 shrink-0 text-info" /> ارسال عادی ({price(35000)}) و پیشتاز ({price(75000)})</li>
              <li className="flex items-center gap-2.5"><RotateCcw className="size-5 shrink-0 text-gold" /> ۷ روز ضمانت بازگشت کالا</li>
            </ul>
          </div>
        </div>
      </article>

      <section className="mt-8 space-y-6" aria-label="مشخصات و نظرات">
        <Panel title="مشخصات فنی">
          {specs.length ? (
            <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {specs.map(({ key, value, guide, title }) => (
                <SpecTile key={key} label={title} guide={guide} value={value} unit={unitOf(key)} colorLike={/color|رنگ/i.test(key + title)} />
              ))}
            </dl>
          ) : <p className="text-sm text-muted-foreground">مشخصاتی ثبت نشده است.</p>}
        </Panel>
        <Reviews productId={p._id} />
      </section>

      {p.categoryId && <Similar categoryId={p.categoryId._id} currentId={p._id} />}

      {/* Mobile slide-up buy dock */}
      <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-3xl border-t bg-card pb-[env(safe-area-inset-bottom)] shadow-dock animate-in slide-in-from-bottom duration-500 ease-out md:hidden">
        <SupportFab className="absolute -top-6 left-4" />
        <div className="flex items-end justify-between px-4 pb-4 pt-9">
          <div className="flex items-center gap-2">
            {!out && inCart > 0 && <Stepper {...stepperProps} compact />}
            <button onClick={wish} aria-label={inWish ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"} aria-pressed={inWish} className={cn("grid size-10 place-items-center rounded-xl border transition", inWish ? "border-gold/60 bg-gold/10 text-gold" : "text-muted-foreground hover:border-gold hover:text-gold")}><Heart className={cn("size-5", inWish && "fill-current")} /></button>
          </div>
          <div className="text-end">
            <p className="text-[11px] text-muted-foreground">قیمت</p>
            <p className="text-lg font-black">{price(p.price * Math.max(1, inCart))}</p>
          </div>
        </div>
        {inCart ? (
          <Link to="/cart" className="flex w-full items-center justify-center gap-2 bg-gold py-5 text-base font-bold text-gold-foreground transition hover:bg-gold/90">
            <ShoppingCart className="size-5" /> مشاهده سبد خرید
          </Link>
        ) : (
          <button disabled={out || add.isPending} onClick={addToCart}
            className="flex w-full items-center justify-center gap-2 bg-gold py-5 text-base font-bold text-gold-foreground transition hover:bg-gold/90 disabled:opacity-60">
            <ShoppingCart className="size-5" /> {out ? "ناموجود" : "افزودن به سبد خرید"}
          </button>
        )}
      </div>
    </div>
  );
}

/** One technical spec as a small card: label on top, value below (yes/no as an icon, lists as chips, colours with a swatch). */
function SpecTile({ label, guide, value, unit, colorLike }: { label: string; guide?: string | undefined; value: unknown; unit?: string | null | undefined; colorLike?: boolean }) {
  const list = Array.isArray(value) ? value : null;
  const text = specValue(value, unit);
  const wide = typeof value !== "boolean" && !list && text.length > 28;
  return (
    <div className={cn("min-w-0 rounded-xl border border-s-[3px] border-s-gold/70 bg-muted/40 px-3.5 py-3", wide && "sm:col-span-2")}>
      <dt className="text-xs text-muted-foreground" title={guide}>{label}</dt>
      <dd className="mt-1 break-words text-sm font-bold leading-6">
        {typeof value === "boolean" ? (
          value
            ? <span className="inline-flex items-center gap-1 text-success"><Check className="size-4" /> دارد</span>
            : <span className="inline-flex items-center gap-1 text-muted-foreground"><X className="size-4" /> ندارد</span>
        ) : list ? (
          <span className="flex flex-wrap gap-1.5">
            {list.map((v, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs font-medium">
                {colorLike && <span className="size-3 rounded-full border" style={{ background: SWATCH[String(v)] ?? "var(--muted)" }} />}
                {specValue(v)}
              </span>
            ))}
          </span>
        ) : text}
      </dd>
    </div>
  );
}

function Stepper({ qty, inc, dec, trash, incDisabled, disabled }: {
  qty: number; inc: () => void; dec: () => void; compact?: boolean;
  trash?: boolean; incDisabled?: boolean; disabled?: boolean;
}) {
  return (
    <div className={"flex h-10 items-center rounded-full border bg-background"}>
      <button className="grid h-full w-9 place-items-center text-gold disabled:opacity-40" onClick={inc} disabled={disabled || incDisabled} aria-label="افزایش تعداد"><Plus className="size-4" /></button>
      <span className="w-7 text-center font-bold">{faNum(qty)}</span>
      <button className={cn("grid h-full w-9 place-items-center disabled:opacity-40", trash ? "text-danger" : "text-muted-foreground")} onClick={dec} disabled={disabled} aria-label={trash ? "حذف از سبد خرید" : "کاهش تعداد"}>
        {trash ? <Trash2 className="size-4" /> : <Minus className="size-4" />}
      </button>
    </div>
  );
}

function Gallery({ images, title, onPick }: { images: string[]; title: string; onPick: () => void }) {
  const list = images?.length ? images : [""];
  const n = list.length;
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const touchX = useRef<number | null>(null);
  const go = (d: number) => { setI((x) => (x + d + n) % n); onPick(); };
  useEffect(() => { setI(0); }, [images?.[0]]);
  // RTL: swiping right reveals the next photo
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => { touchX.current = e.touches[0]?.clientX ?? null; },
    onTouchEnd: (e: React.TouchEvent) => {
      if (touchX.current == null) return;
      const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
      touchX.current = null;
      if (Math.abs(dx) > 40) go(dx > 0 ? 1 : -1);
    },
  };
  const arrows = n > 1 && (
    <>
      <button onClick={() => go(-1)} aria-label="تصویر قبلی" className="absolute start-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-card/85 shadow-card backdrop-blur hover:bg-card"><ChevronRight className="size-5" /></button>
      <button onClick={() => go(1)} aria-label="تصویر بعدی" className="absolute end-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-card/85 shadow-card backdrop-blur hover:bg-card"><ChevronLeft className="size-5" /></button>
    </>
  );
  return (
    <div>
      <div className="relative mx-auto aspect-square w-full max-w-[400px] overflow-hidden rounded-3xl border bg-muted md:mx-0" {...swipe} aria-roledescription="carousel" aria-label="ورق زدن تصاویر محصول">
        <div className="flex h-full transition-transform duration-300 ease-out" style={{ transform: `translateX(${i * 100}%)` }}>
          {list.map((src, k) => <img key={k} src={src} alt={n > 1 ? `${title} - تصویر ${faNum(k + 1)}` : title} loading={k === 0 ? "eager" : "lazy"} decoding="async" className="size-full shrink-0 object-cover" draggable={false} />)}
        </div>
        {arrows}
        {n > 1 && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {list.map((_, k) => <button key={k} onClick={() => setI(k)} aria-label={`تصویر ${faNum(k + 1)}`} className={cn("h-2 rounded-full bg-card shadow transition-all", k === i ? "w-6 bg-gold" : "w-2 opacity-70")} />)}
          </div>
        )}
        <button onClick={() => setZoom(true)} aria-label="نمایش تمام‌صفحه" className="absolute bottom-3 right-3 grid size-9 place-items-center rounded-full bg-card/85 shadow-card backdrop-blur hover:bg-card"><Maximize2 className="size-4" /></button>
      </div>
      {n > 1 && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {list.map((im, k) => (
            <button key={k} onClick={() => { setI(k); onPick(); }} className={cn("size-14 shrink-0 overflow-hidden rounded-xl border-2", k === i ? "border-gold" : "border-transparent opacity-80")}>
              <img src={im} alt={`${title} - تصویر کوچک ${faNum(k + 1)}`} loading="lazy" decoding="async" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent dir="rtl" className="max-w-[96vw] gap-2 border-0 bg-background p-2 sm:max-w-4xl sm:rounded-3xl">
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <DialogDescription className="sr-only">تصویر بزرگ محصول</DialogDescription>
          <div className="relative overflow-hidden rounded-2xl bg-muted" {...swipe}>
            <img src={list[i]?.replace(/w=\d+&h=\d+/, "w=1600&h=1600")} alt={title} decoding="async" className="max-h-[80vh] w-full object-contain" />
            {arrows}
          </div>
          <p className="text-center text-xs text-muted-foreground">{faNum(i + 1)} از {faNum(n)}</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Similar({ categoryId, currentId }: { categoryId: string; currentId: string }) {
  const q = useQuery({
    queryKey: ["similar", categoryId],
    queryFn: async () => (await api<Product[]>("GET", "/api/products", { query: { category: categoryId, limit: 12 } })).data ?? [],
  });
  const items = (q.data ?? []).filter((x) => x._id !== currentId);
  if (!q.isLoading && !items.length) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-xl font-black">محصولات مشابه</h2>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {q.isLoading ? Array.from({ length: 4 }).map((_, k) => <Skel key={k} className="aspect-[3/4] w-44 shrink-0 sm:w-56" />)
          : items.map((x) => <div key={x._id} className="w-44 shrink-0 snap-start sm:w-56"><ProductCard p={x} /></div>)}
      </div>
    </section>
  );
}

function Reviews({ productId }: { productId: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [rating, setRating] = useState("");
  const [verified, setVerified] = useState("");
  const [sort, setSort] = useState("newest");
  const summary = useQuery({ queryKey: ["rsum", productId], queryFn: async () => (await api<any>("GET", `/api/reviews/product/${productId}/summary`)).data });
  const list = useQuery({ queryKey: ["reviews", productId, page, rating, verified, sort], queryFn: () => api<any[]>("GET", `/api/reviews/product/${productId}`, { query: { page, limit: 5, rating, verified, sort } }) });
  const [myRating, setMyRating] = useState(5);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const s = summary.data;

  const submit = async () => {
    if (comment.trim().length < 2) { toast.error("متن نظر باید حداقل ۲ کاراکتر باشد."); return; }
    setSending(true);
    try {
      await api("POST", "/api/reviews", { body: { productId, rating: myRating, comment: comment.trim() } });
      toast.success("نظر شما با موفقیت ثبت شد و پس از تایید مدیریت نمایش داده می‌شود");
      setComment(""); qc.invalidateQueries({ queryKey: ["reviews", productId] });
    } catch (e) { toastErr(e); } finally { setSending(false); }
  };

  return (
    <Panel title="امتیاز و نظرات کاربران">
      {s && (
        <div className="mb-5 flex flex-col gap-5 rounded-2xl bg-muted/60 p-4 sm:flex-row sm:items-center lg:max-w-2xl">
          <div className="text-center"><p className="text-4xl font-black">{faNum(s.average)}</p><Stars value={s.average} /><p className="text-xs text-muted-foreground">از {faNum(s.total)} نظر</p></div>
          <div className="flex-1 space-y-1.5">
            {[5, 4, 3, 2, 1].map((n) => {
              const c = s.distribution[String(n)] || 0;
              return (
                <div key={n} className="flex items-center gap-2 text-xs">
                  <span className="w-4">{faNum(n)}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-border"><div className="h-full rounded-full bg-gold" style={{ width: `${s.total ? (c / s.total) * 100 : 0}%` }} /></div>
                  <span className="w-6 text-muted-foreground">{faNum(c)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <select className={selectCls} value={rating} onChange={(e) => { setRating(e.target.value); setPage(1); }}><option value="">همه امتیازها</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{faNum(n)} ستاره</option>)}</select>
        <select className={selectCls} value={verified} onChange={(e) => { setVerified(e.target.value); setPage(1); }}><option value="">همه کاربران</option><option value="true">فقط خریداران</option><option value="false">سایر کاربران</option></select>
        <select className={selectCls} value={sort} onChange={(e) => setSort(e.target.value)}><option value="newest">جدیدترین</option><option value="oldest">قدیمی‌ترین</option><option value="rating_desc">بیشترین امتیاز</option><option value="rating_asc">کمترین امتیاز</option></select>
      </div>
      <ul className="grid gap-3 lg:grid-cols-2 lg:items-start">
        {list.data?.data?.map((r) => (
          <li key={r._id} className="rounded-xl border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-sm">{[r.userId?.firstName, r.userId?.lastName].filter(Boolean).join(" ") || "کاربر"}</b>
              <Stars value={r.rating} size={12} />
              {r.isVerifiedPurchase && <Pill t="success"><BadgeCheck className="size-3" /> خریدار واقعی محصول</Pill>}
              <span className="ms-auto text-xs text-muted-foreground">{jdate(r.createdAt)}</span>
            </div>
            <p className="mt-2 text-sm leading-7">{r.comment}</p>
          </li>
        ))}
        {list.data && !list.data.data?.length && <p className="text-center text-sm text-muted-foreground lg:col-span-2">نظری یافت نشد.</p>}
      </ul>
      <Pagination pagination={list.data?.pagination} onPage={setPage} />
      <div className="mt-6 border-t pt-5">
        <p className="mb-2 font-bold">ثبت نظر شما</p>
        {user ? (
          <div className="max-w-2xl space-y-3">
            <Stars value={myRating} size={22} onChange={setMyRating} />
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} placeholder="تجربه خود از این محصول را بنویسید (حداقل ۲ کاراکتر)" rows={4} />
            <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">{faNum(comment.length)}/۲۰۰۰</span><Button variant="gold" disabled={sending} onClick={submit}>ارسال نظر</Button></div>
          </div>
        ) : <p className="text-sm">برای ثبت نظر <Link to="/login" className="text-gold">وارد شوید</Link>.</p>}
      </div>
    </Panel>
  );
}
