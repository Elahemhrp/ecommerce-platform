import { Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { faNum, price } from "@/lib/format";
import { toastErr, useAuth, useCart } from "@/lib/hooks";
import { Empty } from "./bits";

export function CartItems({ compact }: { compact?: boolean }) {
  const { cart, update, remove } = useCart();
  if (!cart.items.length)
    return (
      <Empty icon={<ShoppingBag />} title="سبد خرید شما خالی است">
        <Button asChild variant="gold"><Link to="/products">مشاهده محصولات</Link></Button>
      </Empty>
    );
  return (
    <ul className="divide-y">
      {cart.items.map((i) => (
        <li key={i.productId} className="flex gap-3 py-3">
          <img src={i.image ?? ""} alt={i.title} loading="lazy" decoding="async" className={compact ? "size-16 rounded-lg object-cover" : "size-24 rounded-xl object-cover"} />
          <div className="flex flex-1 flex-col gap-1">
            <Link to="/product/$slug" params={{ slug: i.slug }} className="line-clamp-1 font-medium hover:text-gold">{i.title}</Link>
            <span className="text-xs text-muted-foreground">{price(i.price)} · موجودی {faNum(i.stock)}</span>
            <div className="mt-auto flex items-center justify-between">
              <div className="flex items-center gap-1 rounded-lg border">
                <button className="p-1.5 disabled:opacity-40" disabled={i.quantity >= Math.min(100, i.stock)} onClick={() => update.mutate({ productId: i.productId, quantity: i.quantity + 1 })}><Plus className="size-3.5" /></button>
                <span className="w-6 text-center text-sm">{faNum(i.quantity)}</span>
                <button className="p-1.5 disabled:opacity-40" disabled={i.quantity <= 1} onClick={() => update.mutate({ productId: i.productId, quantity: i.quantity - 1 })}><Minus className="size-3.5" /></button>
              </div>
              <span className="text-sm font-bold">{price(i.itemTotal)}</span>
              <button aria-label="حذف" onClick={() => remove.mutate(i.productId)} className="text-danger"><Trash2 className="size-4" /></button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DiscountBox() {
  const { user, loading: authLoading } = useAuth();
  const { cart, applyDiscount, removeDiscount } = useCart();
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<any>(null);
  if (authLoading) return <div aria-hidden className="h-10 animate-pulse rounded-xl bg-muted" />;
  if (!user) return <p className="text-sm text-muted-foreground">برای استفاده از کد تخفیف <Link to="/login" search={{ redirect: "/cart" }} className="text-gold">وارد شوید</Link>.</p>;
  if (cart.discount)
    return (
      <div className="flex items-center justify-between rounded-xl border border-success/40 bg-success/10 p-3 text-sm">
        <span className="flex items-center gap-2 text-success"><Tag className="size-4" /> کد <b>{cart.discount.code}</b> اعمال شد ({cart.discount.type === "percentage" ? `${faNum(cart.discount.value)}٪` : price(cart.discount.value)})</span>
        <Button size="sm" variant="ghost" onClick={() => removeDiscount.mutate(undefined as never)}><X /> حذف</Button>
      </div>
    );
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input value={code} onChange={(e) => { setCode(e.target.value); setPreview(null); }} placeholder="کد تخفیف (مثلا OFF10)" dir="ltr" />
        <Button variant="outline" disabled={!code} onClick={async () => {
          try { const r = await api("POST", "/api/discounts/validate", { body: { code } }); setPreview(r.data); toast.success(r.message || "کد معتبر است"); } catch (e) { toastErr(e); }
        }}>پیش‌نمایش</Button>
        <Button variant="gold" disabled={!code || applyDiscount.isPending} onClick={() => applyDiscount.mutate(code)}>اعمال</Button>
      </div>
      {preview && <p className="text-xs text-success">تخفیف {price(preview.discountAmount)} — مبلغ نهایی {price(preview.finalAmount)}</p>}
    </div>
  );
}

export function CartSummary({ shipping }: { shipping?: number }) {
  const { cart } = useCart();
  const base = Math.max(0, cart.totalAmount - cart.discountAmount);
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between"><dt className="text-muted-foreground">جمع کالاها</dt><dd>{price(cart.totalAmount)}</dd></div>
      <div className="flex justify-between text-success"><dt>تخفیف</dt><dd>{cart.discountAmount ? "−" + price(cart.discountAmount) : "—"}</dd></div>
      {shipping !== undefined && <div className="flex justify-between"><dt className="text-muted-foreground">هزینه ارسال</dt><dd>{price(shipping)}</dd></div>}
      <div className="flex justify-between border-t pt-2 text-base font-bold"><dt>مبلغ قابل پرداخت</dt><dd className="text-gold">{price(base + (shipping ?? 0))}</dd></div>
    </dl>
  );
}
