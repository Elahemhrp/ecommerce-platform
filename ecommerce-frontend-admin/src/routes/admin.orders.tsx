import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { CardActions, CardFields, CellRow, DataCard, DesktopTable, MobileList, MobileState, Pill, RowActions, Td, Th } from "@/components/admin/DataTable";
import { Mono, PageHeader, Panel, TableEmpty, TableLoading } from "@/components/admin/common";
import { DateRangeField, Field, FilterCard, NumberRangeField, SearchInput, SelectField, mapOptions } from "@/components/admin/fields";
import { useAdminQuery, useFilters, useValidParams } from "@/components/admin/hooks";
import { MapBadge, ToneBadge } from "@/components/admin/StatusBadge";
import { OrderDetailModal } from "@/components/admin/OrderDetailModal";
import { faDigits, formatDate, formatPhone, formatPrice, fullName, isObjectId } from "@/lib/admin/format";
import { ORDER_STATUS, PAYMENT_STATUS, SHIPPING } from "@/lib/admin/labels";
import { countActiveFilters, validateRanges } from "@/lib/admin/query";
import type { Order } from "@/lib/admin/types";

export const Route = createFileRoute("/admin/orders")({
  head: () => ({
    meta: [
      { title: "مدیریت سفارش‌ها | پنل فروشگاه" },
      { name: "description", content: "پیگیری سفارش‌ها، وضعیت پرداخت، ارسال و گردش وضعیت سفارش." },
      { property: "og:title", content: "مدیریت سفارش‌ها | پنل فروشگاه" },
      { property: "og:description", content: "پیگیری سفارش‌ها، وضعیت پرداخت، ارسال و گردش وضعیت سفارش." },
    ],
  }),
  component: OrdersPage,
});

const INITIAL = {
  search: "", status: "", paymentStatus: "", shippingType: "", hasDiscount: "", discountCode: "", userId: "",
  minAmount: "", maxAmount: "", createdFrom: "", createdTo: "", paidFrom: "", paidTo: "", sort: "newest",
};

function OrdersPage() {
  const f = useFilters(INITIAL);
  const [openId, setOpenId] = useState<number | null>(null);
  const errors = validateRanges([
    { kind: "number", from: f.filters.minAmount, to: f.filters.maxAmount, label: "مبلغ نهایی" },
    { kind: "date", from: f.filters.createdFrom, to: f.filters.createdTo, label: "تاریخ ثبت" },
    { kind: "date", from: f.filters.paidFrom, to: f.filters.paidTo, label: "تاریخ پرداخت" },
  ]);
  if (f.filters.userId && !isObjectId(f.filters.userId)) errors.push("شناسه کاربر باید ۲۴ کاراکتر هگزادسیمال باشد.");
  const params = useValidParams({ ...f.filters, page: f.page, limit: f.limit }, errors);
  const q = useAdminQuery<Order[]>("/api/orders/admin/all", params);
  const rows = q.data?.data ?? [];

  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader title="مدیریت سفارش‌ها" description="مشاهده سفارش‌ها و مدیریت گردش وضعیت" icon={<ShoppingBag className="h-5 w-5" />} />
      <FilterCard
        activeCount={countActiveFilters(f.filters, ["sort"])}
        onReset={f.reset}
        errors={errors}
        search={<SearchInput value={f.filters.search} onChange={(v) => f.set("search", v)} placeholder="شماره سفارش، کد رهگیری یا کد تخفیف…" />}
        extra={
          <SelectField className="w-40" allLabel={false} value={f.filters.sort} onChange={(v) => f.set("sort", v)}
            options={[{ value: "newest", label: "جدیدترین" }, { value: "oldest", label: "قدیمی‌ترین" }, { value: "amount_desc", label: "بیشترین مبلغ" }, { value: "amount_asc", label: "کمترین مبلغ" }]} />
        }
      >
        <Field label="وضعیت سفارش"><SelectField value={f.filters.status} onChange={(v) => f.set("status", v)} options={mapOptions(ORDER_STATUS)} /></Field>
        <Field label="وضعیت پرداخت"><SelectField value={f.filters.paymentStatus} onChange={(v) => f.set("paymentStatus", v)} options={mapOptions(PAYMENT_STATUS)} /></Field>
        <Field label="نوع ارسال"><SelectField value={f.filters.shippingType} onChange={(v) => f.set("shippingType", v)} options={mapOptions(SHIPPING)} /></Field>
        <Field label="دارای تخفیف"><SelectField value={f.filters.hasDiscount} onChange={(v) => f.set("hasDiscount", v)} options={[{ value: "true", label: "بله" }, { value: "false", label: "خیر" }]} /></Field>
        <Field label="کد تخفیف"><Input className="bg-card" dir="ltr" value={f.filters.discountCode} onChange={(e) => f.set("discountCode", e.target.value.toUpperCase())} /></Field>
        <Field label="شناسه کاربر"><Input className="bg-card font-mono" dir="ltr" value={f.filters.userId} onChange={(e) => f.set("userId", e.target.value.trim())} /></Field>
        <NumberRangeField label="مبلغ نهایی (تومان)" min={f.filters.minAmount} max={f.filters.maxAmount} onChange={(a, b) => f.patch({ minAmount: a, maxAmount: b })} />
        <DateRangeField label="تاریخ ثبت" from={f.filters.createdFrom} to={f.filters.createdTo} onChange={(a, b) => f.patch({ createdFrom: a, createdTo: b })} />
        <DateRangeField label="تاریخ پرداخت" from={f.filters.paidFrom} to={f.filters.paidTo} onChange={(a, b) => f.patch({ paidFrom: a, paidTo: b })} />
      </FilterCard>

      <Panel className="rounded-2xl">
        {/* ── Mobile: data cards ── */}
        <MobileList>
          <MobileState loading={q.isPending} error={q.error} empty={rows.length === 0} onRetry={() => q.refetch()}>
            {rows.map((o) => (
              <DataCard
                key={o.id}
                onClick={() => setOpenId(o.id)}
                title={<>سفارش <Mono fa className="text-sm font-bold">#{o.id}</Mono></>}
                subtitle={`${fullName(o.user)} · ${formatPhone(o.user?.phoneNumber)}`}
                badge={<MapBadge map={ORDER_STATUS} value={o.status} />}
                footer={
                  <CardActions>
                    <Button variant="outline" onClick={() => setOpenId(o.id)}><Eye /> جزئیات سفارش</Button>
                  </CardActions>
                }
              >
                <CardFields
                  items={[
                    { label: "مبلغ نهایی", value: <span className="text-accent-foreground">{formatPrice(o.finalAmount)}</span> },
                    { label: "وضعیت پرداخت", value: <MapBadge map={PAYMENT_STATUS} value={o.paymentStatus} /> },
                    { label: "مبلغ کل", value: <span className="text-xs">{formatPrice(o.totalAmount)}</span> },
                    { label: "نوع ارسال", value: <ToneBadge tone={o.shippingType === "express" ? "info" : "neutral"}>{SHIPPING[o.shippingType] ?? o.shippingType}</ToneBadge> },
                    { label: "تخفیف", value: o.discountCode ? <span className="text-danger">− {formatPrice(o.discountAmount)}</span> : "—" },
                    { label: "کد رهگیری", value: <Mono fa>{o.refId ?? "—"}</Mono> },
                    { label: "تاریخ ثبت", value: <span className="text-xs">{formatDate(o.createdAt)}</span>, wide: true },
                  ]}
                />
              </DataCard>
            ))}
          </MobileState>
        </MobileList>

        {/* ── Desktop: balanced table ── */}
        <DesktopTable>
          <TableHeader>
            <TableRow>
              <Th primary>سفارش</Th>
              <Th>مشتری</Th>
              <Th>مبلغ کل</Th>
              <Th>تخفیف</Th>
              <Th>ارسال</Th>
              <Th>مبلغ نهایی</Th>
              <Th>وضعیت</Th>
              <Th>پرداخت</Th>
              <Th>کد رهگیری</Th>
              <Th>تاریخ ثبت / پرداخت</Th>
              <Th>عملیات</Th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isPending ? (
              <TableLoading cols={11} />
            ) : q.error || rows.length === 0 ? (
              <TableEmpty cols={11} error={q.error} onRetry={() => q.refetch()} />
            ) : (
              rows.map((o) => (
                <TableRow key={o.id} className="cursor-pointer" onClick={() => setOpenId(o.id)}>
                  <Td primary><Mono fa className="text-sm font-bold">#{o.id}</Mono></Td>
                  <Td>
                    <div className="whitespace-nowrap font-medium">{fullName(o.user)}</div>
                    <Mono fa className="text-muted-foreground">{o.user?.phoneNumber ?? "—"}</Mono>
                  </Td>
                  <Td className="whitespace-nowrap">{formatPrice(o.totalAmount)}</Td>
                  <Td className="whitespace-nowrap text-xs">
                    {o.discountCode ? (<><ToneBadge tone="gold">{o.discountCode}</ToneBadge><div className="mt-1 text-danger">− {formatPrice(o.discountAmount)}</div></>) : "—"}
                  </Td>
                  <Td className="whitespace-nowrap text-xs">
                    <ToneBadge tone={o.shippingType === "express" ? "info" : "neutral"}>{SHIPPING[o.shippingType] ?? o.shippingType}</ToneBadge>
                    <div className="mt-1 text-muted-foreground">{formatPrice(o.shippingCost)}</div>
                  </Td>
                  <Td className="whitespace-nowrap font-bold text-accent-foreground">{formatPrice(o.finalAmount)}</Td>
                  <Td><MapBadge map={ORDER_STATUS} value={o.status} /></Td>
                  <Td><MapBadge map={PAYMENT_STATUS} value={o.paymentStatus} /></Td>
                  <Td><Mono fa>{o.refId ?? "—"}</Mono></Td>
                  <Td className="whitespace-nowrap text-xs">
                    <div>{formatDate(o.createdAt)}</div>
                    <div className="text-muted-foreground">{o.paidAt ? formatDate(o.paidAt) : "پرداخت نشده"}</div>
                  </Td>
                  <Td>
                    <RowActions>
                      <Button size="sm" variant="outline" className="rounded-lg" onClick={(e) => { e.stopPropagation(); setOpenId(o.id); }}><Eye /> جزئیات</Button>
                    </RowActions>
                  </Td>
                </TableRow>
              ))
            )}
          </TableBody>
        </DesktopTable>
        <AdminPagination pagination={q.data?.pagination} limit={f.limit} onPageChange={f.setPage} onLimitChange={f.setLimit} />
      </Panel>
      <OrderDetailModal orderId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
