import { createFileRoute, Link } from "@tanstack/react-router";
import { seoHead, titles } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { Loader2, XCircle } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OrderReceipt, SMS_NOTICE, SmsBadge, SuccessBadge, greetName } from "@/components/shop/OrderReceipt";
import { Skel } from "@/components/shop/bits";
import { fullName } from "@/lib/account";
import { api, errMessages } from "@/lib/api";
import { useAuth, useCart } from "@/lib/hooks";

export const Route = createFileRoute("/payment/verify")({
  validateSearch: (s: any) => ({ Authority: String(s.Authority ?? ""), Status: String(s.Status ?? "") }),
  head: () => seoHead({
    title: titles.page("نتیجه پرداخت"),
    description: "نتیجه پرداخت سفارش و کد رهگیری.",
    path: "/payment/verify",
    noindex: true,
  }),
  component: Verify,
});

function Verify() {
  const { Authority, Status } = Route.useSearch();
  const { reload } = useCart();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ["verify", Authority, Status], retry: false, queryFn: async () => (await api<{ orderId: number; refId: string }>("GET", "/api/payment/verify", { query: { Authority, Status } })).data! });
  // Full order (amount, shipping, delivery date, address) for the receipt box.
  const order = useQuery({
    queryKey: ["order", String(q.data?.orderId)], enabled: q.isSuccess && !!q.data?.orderId, retry: false,
    queryFn: async () => (await api<any>("GET", `/api/orders/my-orders/${q.data!.orderId}`)).data,
  });
  useEffect(() => { if (q.isSuccess || q.isError) reload(); }, [q.isSuccess, q.isError]);

  // Simulated SMS: once per order, right after payment is confirmed (not again on page refresh).
  useEffect(() => {
    const id = q.data?.orderId;
    if (!q.isSuccess || !id) return;
    const key = `sms-paid:${id}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* ignore */ }
    toast.success(SMS_NOTICE, { id: `sms-paid-${id}`, duration: 6000 });
  }, [q.isSuccess, q.data?.orderId]);

  const o = order.data;
  const address = o ? [o.deliveryProvince, o.deliveryCity, o.deliveryAddress].filter(Boolean).join("، ") + (o.deliveryPostalCode ? `، کد پستی ${o.deliveryPostalCode}` : "") : undefined;

  return (
    <div dir="rtl" className="mx-auto w-full max-w-lg px-4 py-10 text-right sm:py-16">
      {q.isLoading && <div className="flex flex-col items-center gap-3 py-20"><Loader2 className="size-10 animate-spin text-gold" /><p>در حال تایید پرداخت…</p></div>}
      {q.isSuccess && (
        <div className="rounded-3xl border border-success/40 bg-card p-6 shadow-card sm:p-8">
          <div className="text-center">
            <SuccessBadge />
            <h1 className="mt-5 text-2xl font-black leading-10">{greetName(user)} عزیز، سفارش شما با موفقیت ثبت شد!</h1>
            <p className="mt-1 text-sm text-muted-foreground">پرداخت شما با موفقیت انجام و تایید شد.</p>
          </div>
          <div className="mt-5"><SmsBadge /></div>
          <div className="mt-4">
            {order.isLoading ? <Skel className="h-56" /> : (
              <OrderReceipt r={{
                orderId: q.data.orderId,
                trackingCode: q.data.refId,
                finalAmount: o?.finalAmount ?? 0,
                shippingCost: o?.shippingCost ?? 0,
                estimatedDelivery: o?.estimatedDelivery,
                recipient: fullName(user) || undefined,
                address,
              }} />
            )}
          </div>
          <div className="mt-6 grid gap-2">
            <Button asChild variant="gold" size="lg" className="min-h-[48px] rounded-xl"><Link to="/dashboard/orders/$id" params={{ id: String(q.data.orderId) }}>مشاهده جزئیات سفارش در پنل کاربری</Link></Button>
            <Button asChild variant="outline" className="min-h-[44px] rounded-xl"><Link to="/">بازگشت به فروشگاه</Link></Button>
          </div>
        </div>
      )}
      {q.isError && (
        <div className="rounded-3xl border border-danger/40 bg-card p-8 text-center shadow-card">
          <XCircle className="mx-auto size-16 text-danger" />
          <h1 className="mt-4 text-2xl font-black">پرداخت ناموفق بود</h1>
          {errMessages(q.error).map((m) => <p key={m} className="mt-2 text-sm text-danger">{m}</p>)}
          <p className="mt-4 text-sm leading-7 text-muted-foreground">سفارش شما لغو شد و موجودی کالاهای رزرو شده و ظرفیت کد تخفیف به‌صورت خودکار آزاد گردید.</p>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <Button asChild variant="outline" className="min-h-[44px] rounded-xl"><Link to="/cart">بازگشت به سبد</Link></Button>
            <Button asChild variant="default" className="min-h-[44px] rounded-xl"><Link to="/dashboard/orders">سفارش‌های من</Link></Button>
          </div>
        </div>
      )}
    </div>
  );
}
