import { useState } from "react";
import { Ban, CheckCircle2, Lock, MapPin, Truck, User as UserIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/admin/api";
import { formatDate, formatNumber, formatPrice, fullName } from "@/lib/admin/format";
import { GATEWAY, ORDER_STATUS, PAYMENT_STATUS, SHIPPING } from "@/lib/admin/labels";
import type { Order } from "@/lib/admin/types";
import { ConfirmDialog, InfoRow, MapEmbed, Mono } from "./common";
import { MapBadge, ToneBadge } from "./StatusBadge";
import { toastError, toastSuccess } from "./notify";
import { useAdminQuery, useInvalidateAdmin } from "./hooks";

const TRANSITIONS: Record<string, { next: Order["status"]; label: string; icon: typeof Ban; variant: "destructive" | "soft-info" | "soft-success"; confirm: string }> = {
  pending: { next: "cancelled", label: "لغو سفارش (cancelled)", icon: Ban, variant: "destructive", confirm: "سفارش پرداخت‌نشده لغو می‌شود و موجودی کالاها و ظرفیت کد تخفیف آزاد خواهد شد." },
  processing: { next: "shipped", label: "تغییر وضعیت به ارسال‌شده (shipped)", icon: Truck, variant: "soft-info", confirm: "وضعیت سفارش به «ارسال‌شده» تغییر می‌کند." },
  shipped: { next: "delivered", label: "تغییر وضعیت به تحویل‌شده (delivered)", icon: CheckCircle2, variant: "soft-success", confirm: "وضعیت سفارش به «تحویل‌شده» تغییر می‌کند." },
};

export function OrderDetailModal({ orderId, onClose }: { orderId: number | null; onClose: () => void }) {
  const q = useAdminQuery<Order>(orderId ? `/api/orders/admin/${orderId}` : null);
  const order = q.data?.data && q.data.data.id === orderId ? q.data.data : null;
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const invalidate = useInvalidateAdmin();
  const t = order ? TRANSITIONS[order.status] : undefined;

  async function changeStatus() {
    if (!order || !t) return;
    setSaving(true);
    try {
      const res = await api.patch(`/api/orders/admin/${order.id}/status`, { status: t.next });
      toastSuccess(res.message || "وضعیت سفارش بروزرسانی شد");
      await invalidate();
      setConfirm(false);
    } catch (e) {
      toastError(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={orderId !== null} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            جزئیات سفارش <Mono fa className="text-base font-bold">#{orderId}</Mono>
            {order && <MapBadge map={ORDER_STATUS} value={order.status} />}
            {order && <MapBadge map={PAYMENT_STATUS} value={order.paymentStatus} />}
          </DialogTitle>
          <DialogDescription>{order ? `ثبت‌شده در ${formatDate(order.createdAt)}` : "در حال بارگذاری…"}</DialogDescription>
        </DialogHeader>

        {!order ? (
          q.error ? (
            <p className="py-8 text-center text-sm text-danger">{(q.error as Error).message}</p>
          ) : (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          )
        ) : (
          <div className="space-y-5">
            {/* Status workflow */}
            <div className="flex flex-col gap-2 rounded-xl border bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm font-semibold">گردش وضعیت سفارش</div>
              {t ? (
                <Button variant={t.variant} onClick={() => setConfirm(true)}>
                  <t.icon /> {t.label}
                </Button>
              ) : (
                <ToneBadge tone="neutral" className="gap-1 py-1">
                  <Lock className="h-3 w-3" /> وضعیت نهایی (غیرقابل تغییر)
                </ToneBadge>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <section className="rounded-xl border p-4">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
                  <UserIcon className="h-4 w-4 text-primary" /> اطلاعات مشتری
                </h3>
                <InfoRow label="نام">{fullName(order.user)}</InfoRow>
                <InfoRow label="موبایل"><Mono fa>{order.user?.phoneNumber ?? "—"}</Mono></InfoRow>
                <InfoRow label="ایمیل"><Mono>{order.user?.email ?? "—"}</Mono></InfoRow>
                <InfoRow label="شناسه کاربر"><Mono>{order.userId}</Mono></InfoRow>
              </section>
              <section className="rounded-xl border p-4">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
                  <MapPin className="h-4 w-4 text-primary" /> آدرس تحویل
                </h3>
                <InfoRow label="گیرنده">{order.recipientName || "—"}</InfoRow>
                <InfoRow label="موبایل گیرنده"><Mono fa>{order.recipientPhone ?? order.user?.phoneNumber ?? "—"}</Mono></InfoRow>
                <InfoRow label="استان / شهر">{order.deliveryProvince} / {order.deliveryCity}</InfoRow>
                <InfoRow label="آدرس">{order.deliveryAddress ?? "—"}</InfoRow>
                <InfoRow label="کد پستی"><Mono fa>{order.deliveryPostalCode ?? "—"}</Mono></InfoRow>
                {order.deliveryNote && <InfoRow label="توضیحات مشتری">{order.deliveryNote}</InfoRow>}
                <InfoRow label="روش ارسال">{SHIPPING[order.shippingType] ?? order.shippingType} — {formatPrice(order.shippingCost)}</InfoRow>
              </section>
            </div>

            <MapEmbed lat={order.deliveryLatitude} lng={order.deliveryLongitude} />

            <section>
              <h3 className="mb-2 text-sm font-bold">اقلام سفارش</h3>
              <div className="overflow-x-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>محصول</TableHead>
                      <TableHead>شناسه</TableHead>
                      <TableHead>تعداد</TableHead>
                      <TableHead>قیمت واحد</TableHead>
                      <TableHead>جمع</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(order.items ?? []).map((it) => (
                      <TableRow key={it.id}>
                        <TableCell className="font-medium">{it.title}</TableCell>
                        <TableCell><Mono className="text-muted-foreground">{it.productId}</Mono></TableCell>
                        <TableCell>{formatNumber(it.quantity)}</TableCell>
                        <TableCell className="whitespace-nowrap">{formatPrice(it.price)}</TableCell>
                        <TableCell className="whitespace-nowrap font-semibold">{formatPrice(it.price * it.quantity)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-3 ms-auto max-w-sm rounded-xl border bg-muted/30 p-3">
                <InfoRow label="جمع کل">{formatPrice(order.totalAmount)}</InfoRow>
                <InfoRow label={`تخفیف${order.discountCode ? ` (${order.discountCode})` : ""}`}>
                  <span className="text-danger">− {formatPrice(order.discountAmount)}</span>
                </InfoRow>
                <InfoRow label="هزینه ارسال">{formatPrice(order.shippingCost)}</InfoRow>
                <InfoRow label="مبلغ نهایی"><span className="text-base font-extrabold text-primary">{formatPrice(order.finalAmount)}</span></InfoRow>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-sm font-bold">تلاش‌های پرداخت ({formatNumber(order.payments?.length ?? 0)})</h3>
              <div className="overflow-x-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>شناسه</TableHead>
                      <TableHead>درگاه</TableHead>
                      <TableHead>مبلغ</TableHead>
                      <TableHead>وضعیت</TableHead>
                      <TableHead>کد رهگیری</TableHead>
                      <TableHead>Authority</TableHead>
                      <TableHead>زمان</TableHead>
                      <TableHead>خطا</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(order.payments ?? []).length === 0 && (
                      <TableRow>
                        <TableCell colSpan={8} className="py-6 text-center text-muted-foreground">پرداختی ثبت نشده است</TableCell>
                      </TableRow>
                    )}
                    {(order.payments ?? []).map((p) => (
                      <TableRow key={p.id}>
                        <TableCell><Mono fa>#{p.id}</Mono></TableCell>
                        <TableCell>{GATEWAY[p.gateway] ?? p.gateway}</TableCell>
                        <TableCell className="whitespace-nowrap">{formatPrice(p.amount)}</TableCell>
                        <TableCell><MapBadge map={PAYMENT_STATUS} value={p.status} /></TableCell>
                        <TableCell><Mono fa>{p.refId ?? "—"}</Mono></TableCell>
                        <TableCell><Mono className="block max-w-32 truncate">{p.authority ?? "—"}</Mono></TableCell>
                        <TableCell className="whitespace-nowrap text-xs">{formatDate(p.paidAt ?? p.createdAt)}</TableCell>
                        <TableCell className="text-xs text-danger">{p.errorMessage ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          </div>
        )}
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title={t?.label ?? ""}
          description={t?.confirm}
          confirmLabel="تایید تغییر وضعیت"
          destructive={t?.next === "cancelled"}
          loading={saving}
          onConfirm={changeStatus}
        />
      </DialogContent>
    </Dialog>
  );
}
