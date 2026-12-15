import { createFileRoute, Link } from "@tanstack/react-router";
import { seoHead, titles } from "@/lib/seo";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CartItems, CartSummary, DiscountBox } from "@/components/shop/CartContents";
import { Panel } from "@/components/shop/bits";
import { useAuth, useCart } from "@/lib/hooks";

export const Route = createFileRoute("/cart")({
  head: () => seoHead({
    title: titles.page("سبد خرید"),
    description: "مدیریت کالاهای سبد خرید و اعمال کد تخفیف.",
    path: "/cart",
    noindex: true,
  }),
  component: CartPage,
});

function CartPage() {
  const { user, loading: authLoading } = useAuth();
  const { cart, clear } = useCart();
  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[1fr_380px]">
      <Panel title="سبد خرید" action={cart.items.length > 0 && <Button variant="ghost" size="sm" className="text-danger" onClick={() => clear.mutate()}><Trash2 /> خالی کردن سبد</Button>}>
        <CartItems />
      </Panel>
      {cart.items.length > 0 && (
        <div className="lg:self-stretch">
         <div className="space-y-4 lg:sticky-below-header">
          <Panel title="کد تخفیف"><DiscountBox /></Panel>
          <Panel title="خلاصه فاکتور">
            <CartSummary />
            {authLoading ? (
              <div aria-hidden className="mt-4 h-12 w-full animate-pulse rounded-xl bg-muted" />
            ) : user ? (
              <Button asChild variant="gold" size="lg" className="mt-4 w-full"><Link to="/checkout">ادامه فرایند خرید</Link></Button>
            ) : (
              <>
                <Button asChild variant="gold" size="lg" className="mt-4 w-full"><Link to="/login" search={{ redirect: "/checkout" }}>ورود / ثبت‌نام و ادامه خرید</Link></Button>
                <p className="mt-2 text-center text-xs text-muted-foreground">کالاهای سبد شما بعد از ورود حفظ می‌شود.</p>
              </>
            )}
          </Panel>
         </div>
        </div>
      )}
    </div>
  );
}
