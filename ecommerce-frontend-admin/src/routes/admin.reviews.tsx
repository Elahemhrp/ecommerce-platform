import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Clock, Filter, MessageSquareText, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { CardActions, CardFields, CellRow, DataCard, DesktopTable, MobileList, MobileState, Pill, RowActions, Td, Th } from "@/components/admin/DataTable";
import { BulkBar } from "@/components/admin/BulkBar";
import { BulkDeleteModal } from "@/components/admin/BulkDeleteModal";
import { ConfirmDialog, Mono, PageHeader, Panel, Spinner, TableEmpty, TableLoading } from "@/components/admin/common";
import { DateRangeField, Field, FilterCard, SearchInput, SelectField, mapOptions } from "@/components/admin/fields";
import { useAdminQuery, useFilters, useInvalidateAdmin, useSelection, useValidParams } from "@/components/admin/hooks";
import { MapBadge, ToneBadge } from "@/components/admin/StatusBadge";
import { toastError, toastSuccess } from "@/components/admin/notify";
import { api } from "@/lib/admin/api";
import type { BulkTarget } from "@/lib/admin/bulk";
import { formatDate, formatNumber, fullName, isObjectId } from "@/lib/admin/format";
import { REVIEW_STATUS } from "@/lib/admin/labels";
import { countActiveFilters, validateRanges } from "@/lib/admin/query";
import type { Review, UserRef } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

/** Purchase state of a review: green check "خریده" or red cross "نخریده" (icon sits on the right of the word in RTL). */
function BuyerPill({ bought }: { bought: boolean }) {
  return bought ? (
    <Pill tone="success"><Check className="h-3 w-3" /> خریده</Pill>
  ) : (
    <Pill tone="danger"><X className="h-3 w-3" /> نخریده</Pill>
  );
}

export const Route = createFileRoute("/admin/reviews")({
  head: () => ({
    meta: [
      { title: "نظرات کاربران | پنل فروشگاه" },
      { name: "description", content: "بررسی، تایید و رد نظرات محصولات و حذف گروهی نظرات نامناسب." },
      { property: "og:title", content: "نظرات کاربران | پنل فروشگاه" },
      { property: "og:description", content: "بررسی، تایید و رد نظرات محصولات و حذف گروهی نظرات نامناسب." },
    ],
  }),
  component: ReviewsPage,
});

const INITIAL = { search: "", status: "", productId: "", userId: "", minRating: "", maxRating: "", verified: "", createdFrom: "", createdTo: "", sort: "newest" };
const RATINGS = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${formatNumber(n)} ستاره` }));

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex" aria-label={`${formatNumber(n)} ستاره`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn("h-3.5 w-3.5", i <= n ? "fill-gold text-gold" : "text-border")} />
      ))}
    </span>
  );
}

function ReviewsPage() {
  const f = useFilters(INITIAL);
  const sel = useSelection<string>();
  const invalidate = useInvalidateAdmin();
  const errors = validateRanges([
    { kind: "number", from: f.filters.minRating, to: f.filters.maxRating, label: "امتیاز" },
    { kind: "date", from: f.filters.createdFrom, to: f.filters.createdTo, label: "تاریخ ثبت" },
  ]);
  if (f.filters.productId && !isObjectId(f.filters.productId)) errors.push("شناسه محصول باید ۲۴ کاراکتر هگزادسیمال باشد.");
  if (f.filters.userId && !isObjectId(f.filters.userId)) errors.push("شناسه کاربر باید ۲۴ کاراکتر هگزادسیمال باشد.");
  const params = useValidParams({ ...f.filters, page: f.page, limit: f.limit }, errors);
  const q = useAdminQuery<Review[]>("/api/reviews/admin/all", params);
  const rows = q.data?.data ?? [];
  const pageIds = rows.map((r) => r._id);
  const [bulkTarget, setBulkTarget] = useState<BulkTarget | null>(null);
  const [del, setDel] = useState<Review | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function setStatus(r: Review, status: Review["status"]) {
    setBusy(r._id + status);
    try {
      // Body contains ONLY { status }.
      const res = await api.patch(`/api/reviews/${r._id}/status`, { status });
      toastSuccess(res.message || `وضعیت نظر: ${REVIEW_STATUS[status].label}`);
      await invalidate();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  }
  async function doDelete() {
    if (!del) return;
    setBusy(del._id);
    try {
      await api.del(`/api/reviews/${del._id}`);
      toastSuccess("نظر حذف شد");
      await invalidate();
      setDel(null);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  }

  const productTitle = rows.find((r) => typeof r.productId === "object" && r.productId?._id === f.filters.productId);
  const productLabel = productTitle && typeof productTitle.productId === "object" ? productTitle.productId?.title : "محصول";

  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader title="نظرات کاربران" description="بررسی و مدیریت نظرات و امتیازهای محصولات" icon={<MessageSquareText className="h-5 w-5" />} />
      <FilterCard
        activeCount={countActiveFilters(f.filters, ["sort"])}
        onReset={f.reset}
        errors={errors}
        search={<SearchInput value={f.filters.search} onChange={(v) => f.set("search", v)} placeholder="جستجو در متن نظر…" />}
        extra={
          <SelectField className="w-40" allLabel={false} value={f.filters.sort} onChange={(v) => f.set("sort", v)}
            options={[{ value: "newest", label: "جدیدترین" }, { value: "oldest", label: "قدیمی‌ترین" }, { value: "rating_desc", label: "بیشترین امتیاز" }, { value: "rating_asc", label: "کمترین امتیاز" }]} />
        }
      >
        <Field label="وضعیت"><SelectField value={f.filters.status} onChange={(v) => f.set("status", v)} options={mapOptions(REVIEW_STATUS)} /></Field>
        <Field label="خرید تاییدشده"><SelectField value={f.filters.verified} onChange={(v) => f.set("verified", v)} options={[{ value: "true", label: "فقط خریداران واقعی" }, { value: "false", label: "بدون خرید" }]} /></Field>
        <Field label="حداقل امتیاز"><SelectField value={f.filters.minRating} onChange={(v) => f.set("minRating", v)} options={RATINGS} /></Field>
        <Field label="حداکثر امتیاز"><SelectField value={f.filters.maxRating} onChange={(v) => f.set("maxRating", v)} options={RATINGS} /></Field>
        <Field label="شناسه محصول" hint="یا روی نام محصول در جدول کلیک کنید"><Input className="bg-card font-mono" dir="ltr" value={f.filters.productId} onChange={(e) => f.set("productId", e.target.value.trim())} /></Field>
        <Field label="شناسه کاربر"><Input className="bg-card font-mono" dir="ltr" value={f.filters.userId} onChange={(e) => f.set("userId", e.target.value.trim())} /></Field>
        <DateRangeField label="تاریخ ثبت" from={f.filters.createdFrom} to={f.filters.createdTo} onChange={(a, b) => f.patch({ createdFrom: a, createdTo: b })} />
      </FilterCard>

      <BulkBar
        count={sel.count}
        onClear={sel.clear}
        onDeleteSelected={() => setBulkTarget({ ids: sel.ids })}
        onDeleteAll={() =>
          setBulkTarget({
            all: true,
            filters: { status: f.filters.status === "" ? "rejected" : f.filters.status, productId: isObjectId(f.filters.productId) ? f.filters.productId : "" },
          })
        }
        allLabel={`حذف همه نظرات «${REVIEW_STATUS[f.filters.status || "rejected"].label}»${f.filters.productId ? ` ${productLabel}` : ""}`}
      />

      <Panel className="rounded-2xl">
        {/* ── Mobile: data cards ── */}
        <MobileList>
          <MobileState loading={q.isPending} error={q.error} empty={rows.length === 0} onRetry={() => q.refetch()}>
            {rows.map((r) => {
              const p = typeof r.productId === "object" ? r.productId : null;
              const u = typeof r.userId === "object" ? (r.userId as UserRef | null) : null;
              return (
                <DataCard
                  key={r._id}
                  selected={sel.has(r._id)}
                  checkbox={<Checkbox className="mt-1.5" checked={sel.has(r._id)} onCheckedChange={() => sel.toggle(r._id)} aria-label="انتخاب نظر" />}
                  title={p ? p.title : "محصول حذف‌شده"}
                  subtitle={`${fullName(u)}`}
                  badge={<MapBadge map={REVIEW_STATUS} value={r.status} />}
                  footer={
                    <CardActions>
                      <Button variant="soft-success" className="px-2 text-xs" disabled={r.status === "approved" || !!busy} onClick={() => setStatus(r, "approved")}>
                        {busy === r._id + "approved" ? <Spinner /> : <Check />} تایید
                      </Button>
                      <Button variant="soft-danger" className="px-2 text-xs" disabled={r.status === "rejected" || !!busy} onClick={() => setStatus(r, "rejected")}>
                        {busy === r._id + "rejected" ? <Spinner /> : <X />} رد
                      </Button>
                      <Button variant="soft-info" className="px-2 text-xs" disabled={r.status === "pending" || !!busy} onClick={() => setStatus(r, "pending")}>
                        {busy === r._id + "pending" ? <Spinner /> : <Clock />} انتظار
                      </Button>
                      <Button variant="outline" className="px-2 text-xs text-danger" onClick={() => setDel(r)}><Trash2 /> حذف</Button>
                    </CardActions>
                  }
                >
                  <CardFields
                    items={[
                      { label: "امتیاز", value: <Stars n={r.rating} /> },
                      { label: "خرید", value: <BuyerPill bought={Boolean(r.isVerifiedPurchase)} /> },
                      { label: "تاریخ ثبت", value: <span className="text-xs">{formatDate(r.createdAt)}</span>, wide: true },
                      { label: "متن نظر", wide: true, value: <span className="text-sm font-normal leading-7">{r.comment}</span> },
                    ]}
                  />
                </DataCard>
              );
            })}
          </MobileState>
        </MobileList>

        {/* ── Desktop: balanced table ── */}
        <DesktopTable>
          <TableHeader>
            <TableRow>
              <Th className="w-10"><Checkbox checked={pageIds.length > 0 && pageIds.every((id) => sel.has(id))} onCheckedChange={(v) => sel.setPage(pageIds, Boolean(v))} aria-label="انتخاب همه" /></Th>
              <Th primary>محصول</Th>
              <Th>نویسنده</Th>
              <Th>امتیاز</Th>
              <Th>خرید</Th>
              <Th>متن نظر</Th>
              <Th>وضعیت</Th>
              <Th>تاریخ</Th>
              <Th>بررسی</Th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isPending ? (
              <TableLoading cols={9} />
            ) : q.error || rows.length === 0 ? (
              <TableEmpty cols={9} error={q.error} onRetry={() => q.refetch()} />
            ) : (
              rows.map((r) => {
                const p = typeof r.productId === "object" ? r.productId : null;
                const u = typeof r.userId === "object" ? (r.userId as UserRef | null) : null;
                return (
                  <TableRow key={r._id} data-state={sel.has(r._id) ? "selected" : undefined}>
                    <Td><Checkbox checked={sel.has(r._id)} onCheckedChange={() => sel.toggle(r._id)} aria-label="انتخاب نظر" /></Td>
                    <Td primary>
                      {p ? (
                        <button className="group text-right" onClick={() => f.set("productId", p._id)}>
                          <div className="flex max-w-52 items-center gap-1 truncate font-medium group-hover:text-primary">
                            {p.title} <Filter className="h-3 w-3 opacity-0 group-hover:opacity-100" />
                          </div>
                          <Mono className="block max-w-52 truncate text-right text-muted-foreground">/{p.slug}</Mono>
                        </button>
                      ) : "محصول حذف‌شده"}
                    </Td>
                    <Td>
                      <div className="whitespace-nowrap font-medium">{fullName(u)}</div>
                      <Mono fa className="text-muted-foreground">{u?.phoneNumber ?? u?.email ?? "—"}</Mono>
                    </Td>
                    <Td><CellRow><Stars n={r.rating} /></CellRow></Td>
                    <Td><BuyerPill bought={Boolean(r.isVerifiedPurchase)} /></Td>
                    <Td className="min-w-64 max-w-md text-sm leading-6">{r.comment}</Td>
                    <Td><MapBadge map={REVIEW_STATUS} value={r.status} /></Td>
                    <Td className="whitespace-nowrap text-xs">{formatDate(r.createdAt)}</Td>
                    <Td>
                      <RowActions>
                        {([
                          ["approved", Check, "soft-success", "تایید"],
                          ["rejected", X, "soft-danger", "رد"],
                          ["pending", Clock, "soft-info", "بازگشت به انتظار"],
                        ] as const).map(([st, Icon, variant, label]) => (
                          <Tooltip key={st}>
                            <TooltipTrigger asChild>
                              <span>
                                <Button size="icon" variant={variant} className="h-9 w-9" disabled={r.status === st || !!busy} onClick={() => setStatus(r, st)} aria-label={label}>
                                  {busy === r._id + st ? <Spinner /> : <Icon />}
                                </Button>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>{label}</TooltipContent>
                          </Tooltip>
                        ))}
                        <Button size="icon" variant="ghost" className="h-9 w-9 text-danger" onClick={() => setDel(r)} aria-label="حذف"><Trash2 /></Button>
                      </RowActions>
                    </Td>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </DesktopTable>
        <AdminPagination pagination={q.data?.pagination} limit={f.limit} onPageChange={f.setPage} onLimitChange={f.setLimit} />
      </Panel>

      <BulkDeleteModal open={!!bulkTarget} onOpenChange={(v) => !v && setBulkTarget(null)} endpoint="/api/reviews/bulk" target={bulkTarget} title="حذف گروهی نظرات" onCompleted={() => sel.clear()} />
      <ConfirmDialog open={!!del} onOpenChange={(v) => !v && setDel(null)} title="حذف نظر" description="این نظر برای همیشه حذف می‌شود." confirmLabel="حذف" loading={!!del && busy === del._id} onConfirm={doDelete} />
    </div>
  );
}
