import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CreditCard } from "lucide-react";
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
import { formatDate, formatPhone, formatPrice, fullName, isObjectId, isPositiveInt } from "@/lib/admin/format";
import { GATEWAY, ORDER_STATUS, PAYMENT_STATUS } from "@/lib/admin/labels";
import { countActiveFilters, validateRanges } from "@/lib/admin/query";
import type { Payment } from "@/lib/admin/types";

export const Route = createFileRoute("/admin/payments")({
  head: () => ({
    meta: [
      { title: "تراکنش‌های مالی | پنل فروشگاه" },
      { name: "description", content: "گزارش کامل تراکنش‌های درگاه پرداخت، کدهای رهگیری و خطاها." },
      { property: "og:title", content: "تراکنش‌های مالی | پنل فروشگاه" },
      { property: "og:description", content: "گزارش کامل تراکنش‌های درگاه پرداخت، کدهای رهگیری و خطاها." },
    ],
  }),
  component: PaymentsPage,
});

const INITIAL = { search: "", status: "", gateway: "", orderId: "", userId: "", minAmount: "", maxAmount: "", createdFrom: "", createdTo: "", sort: "newest" };

function PaymentsPage() {
  const f = useFilters(INITIAL);
  const [openId, setOpenId] = useState<number | null>(null);
  const errors = validateRanges([
    { kind: "number", from: f.filters.minAmount, to: f.filters.maxAmount, label: "مبلغ" },
    { kind: "date", from: f.filters.createdFrom, to: f.filters.createdTo, label: "تاریخ" },
  ]);
  if (f.filters.orderId && !isPositiveInt(f.filters.orderId)) errors.push("شماره سفارش باید عدد صحیح مثبت باشد.");
  if (f.filters.userId && !isObjectId(f.filters.userId)) errors.push("شناسه کاربر باید ۲۴ کاراکتر هگزادسیمال باشد.");
  const params = useValidParams({ ...f.filters, page: f.page, limit: f.limit }, errors);
  const q = useAdminQuery<Payment[]>("/api/payment/admin/all", params);
  const rows = q.data?.data ?? [];

  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader title="تراکنش‌های مالی" description="لاگ کامل تلاش‌های پرداخت در درگاه‌ها" icon={<CreditCard className="h-5 w-5" />} />
      <FilterCard
        activeCount={countActiveFilters(f.filters, ["sort"])}
        onReset={f.reset}
        errors={errors}
        search={<SearchInput value={f.filters.search} onChange={(v) => f.set("search", v)} placeholder="جستجوی شناسه تراکنش یا کد رهگیری…" />}
        extra={
          <SelectField className="w-40" allLabel={false} value={f.filters.sort} onChange={(v) => f.set("sort", v)}
            options={[{ value: "newest", label: "جدیدترین" }, { value: "oldest", label: "قدیمی‌ترین" }, { value: "amount_desc", label: "بیشترین مبلغ" }, { value: "amount_asc", label: "کمترین مبلغ" }]} />
        }
      >
        <Field label="وضعیت"><SelectField value={f.filters.status} onChange={(v) => f.set("status", v)} options={mapOptions(PAYMENT_STATUS)} /></Field>
        <Field label="درگاه"><SelectField value={f.filters.gateway} onChange={(v) => f.set("gateway", v)} options={mapOptions(GATEWAY)} /></Field>
        <Field label="شماره سفارش"><Input className="bg-card" inputMode="numeric" value={f.filters.orderId} onChange={(e) => f.set("orderId", e.target.value)} /></Field>
        <Field label="شناسه کاربر"><Input className="bg-card font-mono" dir="ltr" value={f.filters.userId} onChange={(e) => f.set("userId", e.target.value.trim())} /></Field>
        <NumberRangeField label="مبلغ (تومان)" min={f.filters.minAmount} max={f.filters.maxAmount} onChange={(a, b) => f.patch({ minAmount: a, maxAmount: b })} />
        <DateRangeField label="تاریخ ایجاد" from={f.filters.createdFrom} to={f.filters.createdTo} onChange={(a, b) => f.patch({ createdFrom: a, createdTo: b })} />
      </FilterCard>
      <Panel className="rounded-2xl">
        {/* ── Mobile: data cards ── */}
        <MobileList>
          <MobileState loading={q.isPending} error={q.error} empty={rows.length === 0} onRetry={() => q.refetch()}>
            {rows.map((p) => (
              <DataCard
                key={p.id}
                title={<>تراکنش <Mono fa className="text-sm font-bold">#{p.id}</Mono></>}
                subtitle={`${fullName(p.user)} · ${formatPhone(p.user?.phoneNumber)}`}
                badge={<MapBadge map={PAYMENT_STATUS} value={p.status} />}
                footer={
                  p.Order ? (
                    <CardActions>
                      <Button variant="outline" onClick={() => setOpenId(p.Order!.id)}>مشاهده سفارش <Mono fa>#{p.Order.id}</Mono></Button>
                    </CardActions>
                  ) : undefined
                }
              >
                <CardFields
                  items={[
                    { label: "مبلغ", value: formatPrice(p.amount) },
                    { label: "درگاه پرداخت", value: <ToneBadge tone="navy">{GATEWAY[p.gateway] ?? p.gateway}</ToneBadge> },
                    { label: "کد رهگیری", value: <Mono fa>{p.refId ?? "—"}</Mono> },
                    { label: "سفارش مرتبط", value: <Mono fa>#{p.Order?.id ?? p.orderId}</Mono> },
                    { label: "زمان پرداخت", value: <span className="text-xs">{formatDate(p.paidAt)}</span> },
                    { label: "تاریخ ایجاد", value: <span className="text-xs">{formatDate(p.createdAt)}</span> },
                    ...(p.errorMessage ? [{ label: "پیام خطا", wide: true, value: <span className="text-xs font-medium text-danger">{p.errorMessage}</span> }] : []),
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
              <Th primary>شناسه</Th>
              <Th>سفارش مرتبط</Th>
              <Th>مشتری</Th>
              <Th>مبلغ</Th>
              <Th>درگاه</Th>
              <Th>شناسه تراکنش</Th>
              <Th>کد رهگیری</Th>
              <Th>وضعیت</Th>
              <Th>زمان پرداخت</Th>
              <Th>پیام خطا</Th>
              <Th>ایجاد</Th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isPending ? (
              <TableLoading cols={11} />
            ) : q.error || rows.length === 0 ? (
              <TableEmpty cols={11} error={q.error} onRetry={() => q.refetch()} />
            ) : (
              rows.map((p) => (
                <TableRow key={p.id}>
                  <Td primary><Mono fa className="font-bold">#{p.id}</Mono></Td>
                  <Td>
                    {p.Order ? (
                      <button className="hover:underline" onClick={() => setOpenId(p.Order!.id)}>
                        <Mono fa className="font-bold text-primary">#{p.Order.id}</Mono>
                        <div className="mt-1 flex items-center justify-center gap-1"><MapBadge map={ORDER_STATUS} value={p.Order.status} /></div>
                        <div className="text-[11px] text-muted-foreground">{formatPrice(p.Order.finalAmount)}</div>
                      </button>
                    ) : (
                      <Mono fa>#{p.orderId}</Mono>
                    )}
                  </Td>
                  <Td>
                    <div className="whitespace-nowrap font-medium">{fullName(p.user)}</div>
                    <Mono fa className="text-muted-foreground">{p.user?.phoneNumber ?? "—"}</Mono>
                  </Td>
                  <Td className="whitespace-nowrap font-semibold">{formatPrice(p.amount)}</Td>
                  <Td><ToneBadge tone="navy">{GATEWAY[p.gateway] ?? p.gateway}</ToneBadge></Td>
                  <Td><Mono className="inline-block max-w-36 truncate">{p.authority ?? "—"}</Mono></Td>
                  <Td><Mono fa>{p.refId ?? "—"}</Mono></Td>
                  <Td><MapBadge map={PAYMENT_STATUS} value={p.status} /></Td>
                  <Td className="whitespace-nowrap text-xs">{formatDate(p.paidAt)}</Td>
                  <Td className="max-w-48 text-xs text-danger">{p.errorMessage ?? "—"}</Td>
                  <Td className="whitespace-nowrap text-xs">{formatDate(p.createdAt)}</Td>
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
