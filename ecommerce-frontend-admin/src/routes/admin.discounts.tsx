import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BadgePercent, Plus, Power, Trash2, TimerOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { CardActions, CardFields, CellRow, DataCard, DesktopTable, MobileList, MobileState, Pill, RowActions, Td, Th } from "@/components/admin/DataTable";
import { BulkBar } from "@/components/admin/BulkBar";
import { JalaliDatePicker } from "@/components/admin/JalaliDatePicker";
import { BulkDeleteModal } from "@/components/admin/BulkDeleteModal";
import { Avatar, ConfirmDialog, Mono, PageHeader, Panel, Spinner, TableEmpty, TableLoading } from "@/components/admin/common";
import { DateRangeField, Field, FilterCard, NumberInput, SearchInput, SelectField, SwitchField, mapOptions } from "@/components/admin/fields";
import { useAdminQuery, useFilters, useInvalidateAdmin, useSelection, useValidParams } from "@/components/admin/hooks";
import { ActiveBadge, ToneBadge } from "@/components/admin/StatusBadge";
import { ErrorBullets, toastError, toastSuccess } from "@/components/admin/notify";
import { api, errorMessages } from "@/lib/admin/api";
import type { BulkTarget } from "@/lib/admin/bulk";
import { formatDate, formatNumber, formatPrice, fullName, isObjectId, parseNum } from "@/lib/admin/format";
import { DISCOUNT_TYPE } from "@/lib/admin/labels";
import { cn } from "@/lib/utils";
import { countActiveFilters, validateRanges } from "@/lib/admin/query";
import type { Discount, User, UserRef } from "@/lib/admin/types";

export const Route = createFileRoute("/admin/discounts")({
  head: () => ({
    meta: [
      { title: "کدهای تخفیف | پنل فروشگاه" },
      { name: "description", content: "ساخت و مدیریت کدهای تخفیف عمومی و اختصاصی با کنترل ظرفیت و انقضا." },
      { property: "og:title", content: "کدهای تخفیف | پنل فروشگاه" },
      { property: "og:description", content: "ساخت و مدیریت کدهای تخفیف عمومی و اختصاصی با کنترل ظرفیت و انقضا." },
    ],
  }),
  component: DiscountsPage,
});

const INITIAL = { search: "", type: "", isActive: "", expired: "", exhausted: "", scope: "", userId: "", createdFrom: "", createdTo: "", expiresFrom: "", expiresTo: "", sort: "newest" };

function DiscountsPage() {
  const f = useFilters(INITIAL);
  const sel = useSelection<string>();
  const invalidate = useInvalidateAdmin();
  const errors = validateRanges([
    { kind: "date", from: f.filters.createdFrom, to: f.filters.createdTo, label: "تاریخ ایجاد" },
    { kind: "date", from: f.filters.expiresFrom, to: f.filters.expiresTo, label: "تاریخ انقضا" },
  ]);
  if (f.filters.scope === "user" && f.filters.userId && !isObjectId(f.filters.userId)) errors.push("شناسه کاربر باید ۲۴ کاراکتر هگزادسیمال باشد.");
  // Scope selector → mutually exclusive params (never userId together with forEveryone=true).
  const { scope, userId, ...rest } = f.filters;
  const scopeParams = scope === "public" ? { forEveryone: "true" } : scope === "private" ? { forEveryone: "false" } : scope === "user" ? { userId } : {};
  const params = useValidParams({ ...rest, ...scopeParams, page: f.page, limit: f.limit }, errors);
  const q = useAdminQuery<Discount[]>("/api/discounts", params);
  const rows = q.data?.data ?? [];
  const pageIds = rows.map((r) => r._id);
  const [create, setCreate] = useState(false);
  const [bulkTarget, setBulkTarget] = useState<BulkTarget | null>(null);
  const [del, setDel] = useState<Discount | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function toggle(d: Discount) {
    setBusy(d._id);
    try {
      const res = await api.patch(`/api/discounts/${d._id}/toggle`);
      toastSuccess(res.message || "وضعیت کد تغییر کرد");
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
      await api.del(`/api/discounts/${del._id}`);
      toastSuccess(`کد «${del.code}» حذف شد`);
      await invalidate();
      setDel(null);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader
        title="کدهای تخفیف"
        description="کدهای درصدی و مبلغ ثابت، عمومی یا اختصاصی"
        icon={<BadgePercent className="h-5 w-5" />}
        actions={<Button variant="gold" onClick={() => setCreate(true)}><Plus /> کد تخفیف جدید</Button>}
      />
      <FilterCard
        activeCount={countActiveFilters(f.filters, ["sort", "userId"])}
        onReset={f.reset}
        errors={errors}
        search={<SearchInput value={f.filters.search} onChange={(v) => f.set("search", v)} placeholder="جستجوی کد…" />}
        extra={
          <SelectField className="w-40" allLabel={false} value={f.filters.sort} onChange={(v) => f.set("sort", v)}
            options={[{ value: "newest", label: "جدیدترین" }, { value: "oldest", label: "قدیمی‌ترین" }, { value: "expires_asc", label: "نزدیک‌ترین انقضا" }, { value: "expires_desc", label: "دورترین انقضا" }, { value: "most_used", label: "پرمصرف‌ترین" }]} />
        }
      >
        <Field label="محدوده استفاده">
          <SelectField value={f.filters.scope} onChange={(v) => f.patch({ scope: v, userId: v === "user" ? f.filters.userId : "" })} allLabel="همه کدها"
            options={[{ value: "public", label: "عمومی (برای همه)" }, { value: "private", label: "اختصاصی کاربران" }, { value: "user", label: "کاربر خاص" }]} />
        </Field>
        {f.filters.scope === "user" && (
          <Field label="کاربر">
            <UserPicker value={f.filters.userId} onChange={(id) => f.set("userId", id)} />
          </Field>
        )}
        <Field label="نوع"><SelectField value={f.filters.type} onChange={(v) => f.set("type", v)} options={mapOptions(DISCOUNT_TYPE)} /></Field>
        <Field label="وضعیت"><SelectField value={f.filters.isActive} onChange={(v) => f.set("isActive", v)} options={[{ value: "true", label: "فعال" }, { value: "false", label: "غیرفعال" }]} /></Field>
        <Field label="انقضا"><SelectField value={f.filters.expired} onChange={(v) => f.set("expired", v)} options={[{ value: "true", label: "منقضی‌شده" }, { value: "false", label: "معتبر" }]} /></Field>
        <Field label="ظرفیت"><SelectField value={f.filters.exhausted} onChange={(v) => f.set("exhausted", v)} options={[{ value: "true", label: "ظرفیت تمام‌شده" }, { value: "false", label: "دارای ظرفیت" }]} /></Field>
        <DateRangeField label="تاریخ ایجاد" from={f.filters.createdFrom} to={f.filters.createdTo} onChange={(a, b) => f.patch({ createdFrom: a, createdTo: b })} />
        <DateRangeField label="تاریخ انقضا" from={f.filters.expiresFrom} to={f.filters.expiresTo} onChange={(a, b) => f.patch({ expiresFrom: a, expiresTo: b })} />
      </FilterCard>

      <BulkBar
        count={sel.count}
        onClear={sel.clear}
        onDeleteSelected={() => setBulkTarget({ ids: sel.ids })}
        extra={
          <Button size="sm" variant="outline" className="border-warning/40 text-warning-strong hover:bg-warning-soft" onClick={() => setBulkTarget({ all: true, filters: { expired: "true" } })}>
            <TimerOff /> حذف همه کدهای منقضی‌شده
          </Button>
        }
      />

      <Panel className="rounded-2xl">
        {/* ── Mobile: data cards ── */}
        <MobileList>
          <MobileState loading={q.isPending} error={q.error} empty={rows.length === 0} onRetry={() => q.refetch()}>
            {rows.map((d) => {
              const expired = new Date(d.expiresAt).getTime() <= Date.now();
              const exhausted = d.maxUses != null && d.usedCount >= d.maxUses;
              const owner = d.userId && typeof d.userId === "object" ? (d.userId as UserRef) : null;
              return (
                <DataCard
                  key={d._id}
                  selected={sel.has(d._id)}
                  checkbox={<Checkbox className="mt-1.5" checked={sel.has(d._id)} onCheckedChange={() => sel.toggle(d._id)} aria-label={`انتخاب ${d.code}`} />}
                  title={<span dir="ltr" className="inline-block rounded-md border border-dashed border-primary/50 bg-accent px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-accent-foreground">{d.code}</span>}
                  subtitle={DISCOUNT_TYPE[d.type]}
                  badge={<ActiveBadge active={d.isActive} />}
                  footer={
                    <CardActions>
                      <Button variant={d.isActive ? "soft-danger" : "soft-success"} disabled={busy === d._id} onClick={() => toggle(d)}>
                        {busy === d._id ? <Spinner /> : <Power />} {d.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
                      </Button>
                      <Button variant="outline" className="text-danger" onClick={() => setDel(d)}><Trash2 /> حذف</Button>
                    </CardActions>
                  }
                >
                  <CardFields
                    items={[
                      { label: "مقدار تخفیف", value: d.type === "percentage" ? `٪${formatNumber(d.value)}` : formatPrice(d.value) },
                      { label: "حداقل سفارش", value: <span className="text-xs">{formatPrice(d.minOrderAmount)}</span> },
                      { label: "محدوده", value: owner ? <span className="text-xs">{fullName(owner)}</span> : <Pill tone="navy">عمومی</Pill> },
                      { label: "انقضا", value: expired ? <Pill tone="danger">منقضی‌شده</Pill> : <Pill tone="success">معتبر</Pill> },
                      {
                        label: "میزان مصرف",
                        wide: true,
                        value: (
                          <div>
                            <div className="text-xs">{formatNumber(d.usedCount)} / {d.maxUses != null ? formatNumber(d.maxUses) : "نامحدود"} {exhausted && <Pill tone="danger" className="ms-1 px-2 py-0.5 text-[10px]">ظرفیت تمام‌شده</Pill>}</div>
                            {d.maxUses != null && <Progress value={Math.min(100, (d.usedCount / d.maxUses) * 100)} className="mt-1.5 h-1.5" />}
                          </div>
                        ),
                      },
                      { label: "تاریخ انقضا", wide: true, value: <span className="text-xs">{formatDate(d.expiresAt)}</span> },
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
              <Th primary>کد</Th>
              <Th>مقدار</Th>
              <Th>حداقل سفارش</Th>
              <Th>مصرف</Th>
              <Th>انقضا</Th>
              <Th>محدوده</Th>
              <Th>وضعیت</Th>
              <Th>عملیات</Th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isPending ? (
              <TableLoading cols={9} />
            ) : q.error || rows.length === 0 ? (
              <TableEmpty cols={9} error={q.error} onRetry={() => q.refetch()} />
            ) : (
              rows.map((d) => {
                const expired = new Date(d.expiresAt).getTime() <= Date.now();
                const exhausted = d.maxUses != null && d.usedCount >= d.maxUses;
                const owner = d.userId && typeof d.userId === "object" ? (d.userId as UserRef) : null;
                return (
                  <TableRow key={d._id} data-state={sel.has(d._id) ? "selected" : undefined}>
                    <Td><Checkbox checked={sel.has(d._id)} onCheckedChange={() => sel.toggle(d._id)} aria-label={`انتخاب ${d.code}`} /></Td>
                    <Td primary>
                      <span className="inline-block rounded-md border border-dashed border-primary/50 bg-accent px-2 py-1 font-mono text-xs font-bold tracking-wider text-accent-foreground" dir="ltr">{d.code}</span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      <div className="font-bold">{d.type === "percentage" ? `٪${formatNumber(d.value)}` : formatPrice(d.value)}</div>
                      <div className="text-[11px] text-muted-foreground">{DISCOUNT_TYPE[d.type]}{d.type === "percentage" && d.maxDiscount ? ` · سقف ${formatPrice(d.maxDiscount)}` : ""}</div>
                    </Td>
                    <Td className="whitespace-nowrap text-xs">{formatPrice(d.minOrderAmount)}</Td>
                    <Td className="min-w-32">
                      <div className="text-xs">{formatNumber(d.usedCount)} / {d.maxUses != null ? formatNumber(d.maxUses) : "نامحدود"}</div>
                      {d.maxUses != null && <Progress value={Math.min(100, (d.usedCount / d.maxUses) * 100)} className="mx-auto mt-1 h-1.5" />}
                      {exhausted && <ToneBadge tone="danger" className="mt-1">ظرفیت تمام‌شده</ToneBadge>}
                    </Td>
                    <Td className="whitespace-nowrap text-xs">
                      <div>{formatDate(d.expiresAt)}</div>
                      {expired ? <ToneBadge tone="danger" className="mt-1">منقضی‌شده</ToneBadge> : <ToneBadge tone="success" className="mt-1">معتبر</ToneBadge>}
                    </Td>
                    <Td>
                      {owner ? (
                        <div className="flex items-center justify-center gap-2"><Avatar user={owner} size="sm" /><span className="whitespace-nowrap text-xs">{fullName(owner)}</span></div>
                      ) : (
                        <ToneBadge tone="navy">عمومی</ToneBadge>
                      )}
                    </Td>
                    <Td><ActiveBadge active={d.isActive} /></Td>
                    <Td>
                      <RowActions>
                        <Button size="icon" variant={d.isActive ? "soft-danger" : "soft-success"} className="h-9 w-9" disabled={busy === d._id} onClick={() => toggle(d)} aria-label={d.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}>
                          {busy === d._id ? <Spinner /> : <Power />}
                        </Button>
                        <Button size="icon" variant="ghost" className="h-9 w-9 text-danger" onClick={() => setDel(d)} aria-label="حذف"><Trash2 /></Button>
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

      <CreateDiscountDialog open={create} onClose={() => setCreate(false)} />
      <BulkDeleteModal open={!!bulkTarget} onOpenChange={(v) => !v && setBulkTarget(null)} endpoint="/api/discounts/bulk" target={bulkTarget} title="حذف گروهی کدهای تخفیف" onCompleted={() => sel.clear()} />
      <ConfirmDialog open={!!del} onOpenChange={(v) => !v && setDel(null)} title="حذف کد تخفیف" description={del ? `کد «${del.code}» برای همیشه حذف شود؟` : undefined} confirmLabel="حذف" loading={!!del && busy === del._id} onConfirm={doDelete} />
    </div>
  );
}

/** Search users by name/phone/email and pick one (returns its ObjectId). */
function UserPicker({ value, onChange, up }: { value: string; onChange: (id: string) => void; /** open the suggestion list upward (use when the field sits low in a dialog) */ up?: boolean }) {
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState<User | null>(null);
  const q = useAdminQuery<User[]>(term.trim().length >= 2 ? "/api/users/admin/all" : null, { search: term, limit: 6 });
  useEffect(() => {
    if (!value) setPicked(null);
  }, [value]);
  if (value && picked)
    return (
      <div className="flex h-11 items-center gap-2 rounded-xl border bg-card px-2.5">
        <Avatar user={picked} size="sm" />
        <span className="flex-1 truncate text-sm">{fullName(picked)}</span>
        <button onClick={() => { onChange(""); setPicked(null); }} aria-label="حذف انتخاب"><X className="h-4 w-4 text-muted-foreground" /></button>
      </div>
    );
  return (
    <div className="relative">
      <Input className="bg-card" value={term || value} placeholder="نام، موبایل یا شناسه کاربر…" onChange={(e) => {
        const t = e.target.value;
        setTerm(t);
        if (isObjectId(t.trim())) onChange(t.trim());
      }} />
      {term.trim().length >= 2 && !isObjectId(term.trim()) && (
        <div className={cn("scrollbar-right absolute inset-x-0 z-50 max-h-56 overflow-y-auto rounded-md border bg-popover shadow-md", up ? "bottom-full mb-1" : "top-12")}>
          {q.isFetching && <div className="p-2 text-xs text-muted-foreground">در حال جستجو…</div>}
          {(q.data?.data ?? []).map((u) => (
            <button key={u._id} className="flex w-full items-center gap-2 px-2 py-1.5 text-start text-sm hover:bg-accent" onClick={() => { setPicked(u); onChange(u._id); setTerm(""); }}>
              <Avatar user={u} size="sm" />
              <span className="flex-1">{fullName(u)}</span>
              <Mono className="text-muted-foreground">{u.phoneNumber}</Mono>
            </button>
          ))}
          {!q.isFetching && (q.data?.data ?? []).length === 0 && <div className="p-2 text-xs text-muted-foreground">کاربری یافت نشد</div>}
        </div>
      )}
    </div>
  );
}

function CreateDiscountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const invalidate = useInvalidateAdmin();
  const empty = { code: "", type: "percentage" as "percentage" | "fixed", value: "", maxDiscount: "", minOrderAmount: "0", maxUses: "", expiresAt: "", isActive: true, userId: "" };
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) {
      setV(empty);
      setErrors([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const value = parseNum(v.value);
  const maxDiscount = parseNum(v.maxDiscount);
  const minOrder = parseNum(v.minOrderAmount);
  const maxUses = parseNum(v.maxUses);
  const exp = v.expiresAt ? new Date(v.expiresAt) : null;

  const local: string[] = [];
  if (v.code && !/^[A-Z0-9_-]{3,30}$/.test(v.code)) local.push("کد باید ۳ تا ۳۰ کاراکتر و شامل حروف بزرگ انگلیسی، عدد، خط تیره یا زیرخط باشد");
  if (v.value) {
    if (v.type === "percentage" && (value === null || value < 1 || value > 100)) local.push("درصد تخفیف باید بین ۱ تا ۱۰۰ باشد");
    if (v.type === "fixed" && (value === null || value < 1 || !Number.isInteger(value))) local.push("مبلغ ثابت باید عدد صحیح و حداقل ۱ تومان باشد");
  }
  if (v.type === "percentage" && v.maxDiscount && (maxDiscount === null || maxDiscount < 1 || !Number.isInteger(maxDiscount))) local.push("سقف تخفیف باید عدد صحیح و حداقل ۱ تومان باشد");
  if (minOrder === null || minOrder < 0 || !Number.isInteger(minOrder)) local.push("حداقل مبلغ سفارش باید عدد صحیح نامنفی باشد");
  if (v.maxUses && (maxUses === null || maxUses < 1 || !Number.isInteger(maxUses))) local.push("حداکثر دفعات استفاده باید حداقل ۱ باشد");
  if (exp && exp.getTime() <= Date.now()) local.push("تاریخ انقضا باید در آینده باشد");

  async function save() {
    const payload: Record<string, unknown> = {
      code: v.code,
      type: v.type,
      value: value ?? 0,
      minOrderAmount: minOrder ?? 0,
      maxUses: v.maxUses ? maxUses : null,
      expiresAt: exp ? exp.toISOString() : "",
      isActive: v.isActive,
      userId: v.userId || null,
    };
    // maxDiscount is forbidden by the backend for fixed codes → only sent for percentage.
    if (v.type === "percentage" && v.maxDiscount) payload.maxDiscount = maxDiscount;
    setSaving(true);
    setErrors([]);
    try {
      const res = await api.post("/api/discounts", payload);
      toastSuccess(res.message || "کد تخفیف ایجاد شد");
      await invalidate();
      onClose();
    } catch (e) {
      setErrors(errorMessages(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>ایجاد کد تخفیف</DialogTitle>
          <DialogDescription>بدون انتخاب کاربر، کد برای همه مشتریان قابل استفاده است.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="کد تخفیف" required className="sm:col-span-2" hint="فقط حروف بزرگ انگلیسی، عدد، خط تیره (-) و زیرخط (_) — مثال: NOWRUZ1405">
            <Input value={v.code} dir="ltr" className="font-mono tracking-wider" placeholder="NOWRUZ1405" onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s/g, ""))} />
          </Field>
          <Field label="نوع" required>
            <SelectField value={v.type} allLabel={false} onChange={(x) => setV((s) => ({ ...s, type: x as "percentage" | "fixed", maxDiscount: "" }))} options={mapOptions(DISCOUNT_TYPE)} />
          </Field>
          <Field label={v.type === "percentage" ? "درصد تخفیف" : "مبلغ تخفیف (تومان)"} required hint={v.type === "fixed" && value ? formatPrice(value) : undefined}>
            <NumberInput value={v.value} onChange={(x) => set("value", x)} />
          </Field>
          {v.type === "percentage" && (
            <Field label="سقف مبلغ تخفیف (تومان)" hint={maxDiscount ? formatPrice(maxDiscount) : "اختیاری"}>
              <NumberInput value={v.maxDiscount} onChange={(x) => set("maxDiscount", x)} />
            </Field>
          )}
          <Field label="حداقل مبلغ سفارش (تومان)" hint={minOrder ? formatPrice(minOrder) : undefined}>
            <NumberInput value={v.minOrderAmount} onChange={(x) => set("minOrderAmount", x)} />
          </Field>
          <Field label="حداکثر دفعات استفاده" hint="خالی = نامحدود">
            <NumberInput value={v.maxUses} onChange={(x) => set("maxUses", x)} />
          </Field>
          <Field label="تاریخ و ساعت انقضا" required hint={exp ? formatDate(exp.toISOString()) : undefined}>
            <JalaliDatePicker withTime value={v.expiresAt} onChange={(x) => set("expiresAt", x)} placeholder="انتخاب تاریخ و ساعت انقضا" />
          </Field>
          <Field label="اختصاص به کاربر (اختیاری)" className="sm:col-span-2">
            <UserPicker up value={v.userId} onChange={(id) => set("userId", id)} />
          </Field>
          <div className="sm:col-span-2"><SwitchField label="فعال" checked={v.isActive} onChange={(x) => set("isActive", x)} /></div>
        </div>
        {(errors.length > 0 || local.length > 0) && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger-strong"><ErrorBullets messages={[...local, ...errors]} /></div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>انصراف</Button>
          <Button variant="gold" onClick={save} disabled={saving || local.length > 0 || !v.code || !v.value || !v.expiresAt}>
            {saving && <Spinner />} ایجاد کد
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
