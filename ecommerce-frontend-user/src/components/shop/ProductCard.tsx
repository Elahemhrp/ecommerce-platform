import { Link } from "@tanstack/react-router";
import { Flame, ImageOff, LayoutGrid, Minus, Plus, Rows3, ShoppingCart, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { faNum, price, specValue } from "@/lib/format";
import { toGuestProduct, useCart } from "@/lib/hooks";
import { setUI, useUI, type ViewMode } from "@/lib/ui-store";
import { cn } from "@/lib/utils";
import { Pill, Stars } from "./bits";

export type Product = {
  _id: string; title: string; slug: string; price: number; stock: number; images: string[]; tags?: string[];
  categoryId?: { _id: string; title: string; slug: string }; description?: string; options?: Record<string, any>; soldCount?: number; createdAt?: string;
  rating?: number; averageRating?: number; reviewCount?: number;
};

/**
 * Product photo with a safe fallback. When the image URL cannot load, browsers paint the alt text
 * (the product title) inside the image box, which collided with the in-stock / out-of-stock badge.
 * On failure we swap in a quiet placeholder icon instead, so no stray title text is ever drawn there.
 */
function CardImage({ src, alt, className }: { src?: string | undefined; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => { setFailed(false); }, [src]);
  // The image may already have failed before React attached onError (server-rendered markup).
  useEffect(() => { const el = ref.current; if (el && el.complete && el.naturalWidth === 0) setFailed(true); }, [src]);

  if (!src || failed)
    return (
      <span role="img" aria-label={alt} className="grid size-full place-items-center bg-muted text-muted-foreground/50">
        <ImageOff className="size-8" aria-hidden="true" />
      </span>
    );
  return <img ref={ref} src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={className} />;
}

/** Short labels + units for the most common spec keys, used in the row card summary. */
const SPEC_HINTS: Record<string, [string, string?]> = {
  ram: ["رم", "گیگابایت"], storage: ["حافظه", "گیگابایت"], cpu: ["پردازنده"], gpu: ["گرافیک"], screen: ["صفحه", "اینچ"],
  battery: ["باتری", "ساعت"], colors: ["رنگ"], brand: ["برند"],
};
const specSummary = (o?: Record<string, any>) =>
  Object.entries(o ?? {}).flatMap(([k, v]) => {
    const h = SPEC_HINTS[k];
    return h && typeof v !== "boolean" ? [`${h[0]}: ${specValue(v, h[1])}`] : [];
  }).slice(0, 3);


/**
 * Add-to-cart control for product cards.
 * quantity 0  -> gold "افزودن" button.
 * quantity >=1 -> pill stepper: Plus (right in RTL) · count · Trash2 (qty 1) / Minus (qty > 1).
 * The shown quantity follows the in-flight mutation so the button swaps instantly on click.
 */
export function AddToCartControl({ p, className }: { p: Product; className?: string }) {
  const { cart, add, update, remove } = useCart();
  const out = p.stock <= 0;
  const inCart = cart.items.find((i) => i.productId === p._id)?.quantity ?? 0;
  const max = Math.max(1, Math.min(100, p.stock));
  const pending = add.isPending || update.isPending || remove.isPending;

  let qty = inCart;
  if (remove.isPending) qty = 0;
  else if (update.isPending && update.variables) qty = (update.variables as { quantity: number }).quantity;
  else if (add.isPending && inCart === 0) qty = 1;

  if (qty <= 0)
    return (
      <Button variant="gold" disabled={out || pending} aria-label={`افزودن ${p.title} به سبد خرید`} className={cn("h-10 rounded-full px-4", className)}
        onClick={() => add.mutate({ productId: p._id, quantity: 1, product: toGuestProduct(p) })}>
        <ShoppingCart /> {out ? "ناموجود" : "افزودن"}
      </Button>
    );

  return (
    <div role="group" aria-label={`تعداد ${p.title} در سبد خرید`} dir="rtl"
      className={cn("inline-flex h-10 min-w-[115px] items-center justify-between gap-3 rounded-full border-2 border-amber-500/80 bg-white px-3 py-1.5 shadow-sm dark:bg-slate-900", className)}>
      <button type="button" disabled={pending || qty >= max} aria-label="افزایش تعداد"
        onClick={() => update.mutate({ productId: p._id, quantity: qty + 1 })}
        className="grid size-7 place-items-center rounded-full text-amber-600 transition hover:bg-amber-500/15 disabled:opacity-40 dark:text-amber-400"><Plus className="size-4" /></button>
      <span className="min-w-5 text-center text-sm font-black tabular-nums" aria-live="polite">{faNum(qty)}</span>
      {qty === 1 ? (
        <button type="button" disabled={pending} aria-label="حذف از سبد خرید" onClick={() => remove.mutate(p._id)}
          className="grid size-7 place-items-center rounded-full text-danger transition hover:bg-danger/10 disabled:opacity-40"><Trash2 className="size-4" /></button>
      ) : (
        <button type="button" disabled={pending} aria-label="کاهش تعداد" onClick={() => update.mutate({ productId: p._id, quantity: qty - 1 })}
          className="grid size-7 place-items-center rounded-full text-muted-foreground transition hover:bg-muted disabled:opacity-40"><Minus className="size-4" /></button>
      )}
    </div>
  );
}

export function ProductCard({ p, badge, layout = "grid" }: { p: Product; badge?: { score: number; count: number }; layout?: ViewMode }) {
  const out = p.stock <= 0;
  const rating = p.averageRating ?? p.rating;

  if (layout === "row") {
    const specs = specSummary(p.options);
    return (
      <div className="flex gap-3 rounded-2xl border bg-card p-3 shadow-card transition hover:border-gold/50">
        <Link to="/product/$slug" params={{ slug: p.slug }} className="relative size-28 shrink-0 overflow-hidden rounded-xl bg-muted sm:size-36">
          <CardImage src={p.images?.[0]} alt={p.title} className="size-full object-cover" />
          {badge && <Pill t="gold" className="absolute bottom-1.5 start-1.5 bg-card/90 px-1.5 text-[10px]"><Flame className="size-3" />{faNum(badge.score)}</Pill>}
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Link to="/product/$slug" params={{ slug: p.slug }} className="line-clamp-2 text-sm font-semibold leading-6 hover:text-gold sm:text-base">{p.title}</Link>
          {specs.length > 0 && <p className="line-clamp-1 text-[11px] text-muted-foreground sm:text-xs">{specs.join(" · ")}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {rating != null && rating > 0 && (
              <span className="inline-flex items-center gap-1 text-xs"><Stars value={rating} size={11} /><b>{faNum(rating)}</b>{p.reviewCount ? <span className="text-muted-foreground">({faNum(p.reviewCount)})</span> : null}</span>
            )}
            {out ? <Pill t="danger" className="px-2 text-[10px]">ناموجود</Pill> : <Pill t="success" className="px-2 text-[10px]">موجود</Pill>}
          </div>
          <div className="mt-auto flex items-center justify-between gap-2">
            <span className="text-sm font-black text-gold sm:text-base">{price(p.price)}</span>
            <AddToCartControl p={p} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-card transition hover:-translate-y-1 hover:border-gold/50">
      <Link to="/product/$slug" params={{ slug: p.slug }} className="relative block aspect-square overflow-hidden bg-muted">
        <CardImage src={p.images?.[0]} alt={p.title} className="size-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex justify-between">
          {out ? <Pill t="danger">ناموجود</Pill> : <Pill t="success">موجود</Pill>}
          {badge && <Pill t="gold" className="bg-card/90"><Flame className="size-3" />{faNum(badge.score)} · {faNum(badge.count)} تعامل</Pill>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        {p.categoryId && <span className="text-xs text-muted-foreground">{p.categoryId.title}</span>}
        <Link to="/product/$slug" params={{ slug: p.slug }} className="line-clamp-2 text-sm font-semibold leading-6 hover:text-gold sm:text-base sm:leading-7">{p.title}</Link>
        <div className="mt-auto flex flex-col gap-2.5 pt-2">
          <span className="text-sm font-bold text-gold sm:text-base">{price(p.price)}</span>
          <AddToCartControl p={p} className="w-full" />
        </div>
      </div>
    </div>
  );
}

/** Grid / row toggle shared by every product list (persisted in the browser). */
export function ViewSwitch() {
  const view = useUI((s) => s.view);
  const btn = (v: ViewMode, label: string, Icon: typeof LayoutGrid) => (
    <button onClick={() => setUI({ view: v })} aria-label={label} title={label} aria-pressed={view === v}
      className={cn("grid size-8 place-items-center rounded-lg transition", view === v ? "bg-card text-gold shadow-sm" : "text-muted-foreground hover:text-foreground")}>
      <Icon className="size-4" />
    </button>
  );
  return (
    <div className="inline-flex items-center gap-0.5 rounded-xl bg-muted p-1" role="group" aria-label="نحوه نمایش">
      {btn("grid", "نمایش شبکه‌ای", LayoutGrid)}
      {btn("row", "نمایش ردیفی", Rows3)}
    </div>
  );
}

export const listCls = (view: ViewMode, cols = "md:grid-cols-3 lg:grid-cols-4") =>
  view === "row" ? "grid grid-cols-1 gap-3" : cn("grid grid-cols-2 gap-3 sm:gap-4", cols);
