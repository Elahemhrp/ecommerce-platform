import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LazyMap } from "@/components/shop/LazyMap";
import { Empty, Panel, Skel, StatusBadge } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { faDigits, faNum, jdate, price } from "@/lib/format";
import { toastErr } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/orders/$id")({ component: OrderDetail });

const STEPS = [["pending", "ثبت سفارش"], ["processing", "پردازش"], ["shipped", "ارسال"], ["delivered", "تحویل"]];

function OrderDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["order", id], retry: false, queryFn: async () => (await api<any>("GET", `/api/orders/my-orders/${id}`)).data });
  const o = q.data;
  if (q.isLoading) return <Skel className="h-96" />;
  if (!o) return <Empty title="سفارش یافت نشد" />;
  const idx = STEPS.findIndex(([s]) => s === o.status);
  const cancel = async () => {
    try { const r = await api("PATCH", `/api/orders/my-orders/${id}/cancel`); toast.success(r.message || "لغو شد"); qc.invalidateQueries({ queryKey: ["order", id] }); qc.invalidateQueries({ queryKey: ["orders"] }); }
    catch (e) { toastErr(e); }
  };
  return (
    <div dir="rtl" className="space-y-6 text-right">
      <h1 className="sr-only">{`فاکتور و جزئیات سفارش ${faDigits(o.id)}`}</h1>
      <Panel title={`سفارش #${faDigits(o.id)}`} action={o.status === "pending" && o.paymentStatus === "pending" && <Button variant="destructive" size="sm" onClick={cancel}><XCircle /> لغو سفارش و آزادسازی موجودی</Button>}>
        {o.status === "cancelled" ? <div className="rounded-xl bg-danger/10 p-3 text-center text-danger">این سفارش لغو شده است</div> : (
          <ol className="flex items-center">
            {STEPS.map(([s, l], i) => (
              <li key={s} className="flex flex-1 flex-col items-center gap-1 text-xs">
                <span className={cn("grid size-8 place-items-center rounded-full border-2", i <= idx ? "border-gold bg-gold text-gold-foreground" : "border-border")}>{i <= idx ? <Check className="size-4" /> : faNum(i + 1)}</span>{l}
              </li>
            ))}
          </ol>
        )}
        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
          {[
            ["وضعیت پرداخت", <StatusBadge s={o.paymentStatus} />], ["روش ارسال", <StatusBadge s={o.shippingType} />], ["هزینه ارسال", price(o.shippingCost)],
            ["تحویل تخمینی", (o.estimatedDelivery || "—")], ["جمع کالاها", price(o.totalAmount)], ["کد تخفیف", o.discountCode || "—"],
            ["مبلغ تخفیف", price(o.discountAmount)], ["مبلغ نهایی", <b className="text-gold">{price(o.finalAmount)}</b>], ["کد رهگیری", o.refId ? faDigits(o.refId) : "—"],
            ["تاریخ پرداخت", jdate(o.paidAt)], ["تاریخ ثبت", jdate(o.createdAt)],
          ].map(([k, v], i) => <div key={i}><dt className="text-muted-foreground">{k}</dt><dd className="mt-1">{v}</dd></div>)}
        </dl>
      </Panel>
      <Panel title="اقلام سفارش">
        <ul className="divide-y text-sm">{o.items.map((i: any) => <li key={i.productId} className="flex justify-between py-2"><span>{i.title} × {faNum(i.quantity)}</span><span>{price(i.price * i.quantity)}</span></li>)}</ul>
      </Panel>
      <Panel title="آدرس تحویل">
        {(o.recipientName || o.recipientPhone) && (
          <p className="mb-2 text-sm">
            <span className="text-muted-foreground">گیرنده: </span>{o.recipientName || "—"}
            {o.recipientPhone && <span dir="ltr" className="ms-3 inline-block">{faDigits(o.recipientPhone)}</span>}
          </p>
        )}
        <p className="text-sm">{[o.deliveryProvince, o.deliveryCity, o.deliveryAddress].filter(Boolean).join("، ")} {o.deliveryPostalCode && `· کد پستی ${faDigits(o.deliveryPostalCode)}`}</p>
        {o.deliveryNote && <p className="mt-2 text-sm"><span className="text-muted-foreground">توضیحات: </span>{o.deliveryNote}</p>}
        {o.deliveryLatitude != null && <div className="mt-3"><LazyMap readOnly lat={Number(o.deliveryLatitude)} lng={Number(o.deliveryLongitude)} /></div>}
      </Panel>
      <Panel title="تلاش‌های پرداخت">
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-muted-foreground"><tr><th className="p-2 text-start">شناسه</th><th className="p-2 text-start">مبلغ</th><th className="p-2 text-start">درگاه</th><th className="p-2 text-start">وضعیت</th><th className="p-2 text-start">کد رهگیری</th><th className="p-2 text-start">تاریخ</th></tr></thead>
          <tbody>{o.payments?.map((p: any) => <tr key={p.id} className="border-t"><td className="p-2">{faDigits(p.id)}</td><td className="p-2">{price(p.amount)}</td><td className="p-2"><StatusBadge s={p.gateway} /></td><td className="p-2"><StatusBadge s={p.status} /></td><td className="p-2">{p.refId ? faDigits(p.refId) : "—"}</td><td className="p-2">{jdate(p.paidAt || p.createdAt)}</td></tr>)}</tbody></table></div>
      </Panel>
      <Link to="/dashboard/orders" className="inline-flex min-h-[44px] items-center gap-1 text-sm text-gold"><ChevronRight className="size-4" /> بازگشت به سفارش‌ها</Link>
    </div>
  );
}
