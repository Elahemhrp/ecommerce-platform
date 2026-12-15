import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, Ban, Eye, MapPin, Monitor, Smartphone, Tablet, Unlock, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { CardActions, CardFields, CellRow, DataCard, DesktopTable, MobileList, MobileState, Pill, RowActions, Td, Th } from "@/components/admin/DataTable";
import { Avatar, ConfirmDialog, InfoRow, MapEmbed, Mono, PageHeader, Panel, TableEmpty, TableLoading } from "@/components/admin/common";
import { DateRangeField, Field, FilterCard, SearchInput, SelectField } from "@/components/admin/fields";
import { useAdminQuery, useCurrentAdmin, useFilters, useInvalidateAdmin, useValidParams } from "@/components/admin/hooks";
import { ActiveBadge, MapBadge, ToneBadge } from "@/components/admin/StatusBadge";
import { toastError, toastSuccess } from "@/components/admin/notify";
import { api } from "@/lib/admin/api";
import { formatDate, formatNumber, formatPhone, formatPrice, fullName, relativeFa } from "@/lib/admin/format";
import { DEVICE, INTERACTION_ACTION, ROLE } from "@/lib/admin/labels";
import { countActiveFilters, validateRanges } from "@/lib/admin/query";
import type { Interaction, User } from "@/lib/admin/types";

export const Route = createFileRoute("/admin/users")({
  head: () => ({
    meta: [
      { title: "مدیریت کاربران | پنل فروشگاه" },
      { name: "description", content: "جستجو، فیلتر، مسدودسازی و بررسی رفتار کاربران فروشگاه." },
      { property: "og:title", content: "مدیریت کاربران | پنل فروشگاه" },
      { property: "og:description", content: "جستجو، فیلتر، مسدودسازی و بررسی رفتار کاربران فروشگاه." },
    ],
  }),
  component: UsersPage,
});

const INITIAL = { search: "", role: "", isActive: "", createdFrom: "", createdTo: "", lastLoginFrom: "", lastLoginTo: "", sort: "newest" };

function UsersPage() {
  const f = useFilters(INITIAL);
  const me = useCurrentAdmin();
  const invalidate = useInvalidateAdmin();
  const errors = validateRanges([
    { kind: "date", from: f.filters.createdFrom, to: f.filters.createdTo, label: "تاریخ ثبت‌نام" },
    { kind: "date", from: f.filters.lastLoginFrom, to: f.filters.lastLoginTo, label: "آخرین ورود" },
  ]);
  const params = useValidParams({ ...f.filters, page: f.page, limit: f.limit }, errors);
  const q = useAdminQuery<User[]>("/api/users/admin/all", params);
  const [drawer, setDrawer] = useState<User | null>(null);
  const [activity, setActivity] = useState<User | null>(null);
  const [toggle, setToggle] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);

  async function doToggle() {
    if (!toggle) return;
    setBusy(true);
    try {
      const res = await api.patch(`/api/users/admin/${toggle._id}/toggle-status`);
      toastSuccess(res.message || "وضعیت کاربر تغییر کرد");
      await invalidate();
      setToggle(null);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  }

  const rows = q.data?.data ?? [];
  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader title="مدیریت کاربران" description="مشاهده، جستجو و مدیریت دسترسی کاربران" icon={<Users className="h-5 w-5" />} />
      <FilterCard
        activeCount={countActiveFilters(f.filters, ["sort"])}
        onReset={f.reset}
        errors={errors}
        search={<SearchInput value={f.filters.search} onChange={(v) => f.set("search", v)} placeholder="جستجوی چندکلمه‌ای در نام، ایمیل یا موبایل…" />}
        extra={
          <SelectField
            className="w-36"
            allLabel={false}
            value={f.filters.sort}
            onChange={(v) => f.set("sort", v)}
            options={[
              { value: "newest", label: "جدیدترین" },
              { value: "oldest", label: "قدیمی‌ترین" },
              { value: "name", label: "نام" },
              { value: "last_login", label: "آخرین ورود" },
            ]}
          />
        }
      >
        <Field label="نقش">
          <SelectField value={f.filters.role} onChange={(v) => f.set("role", v)} options={[{ value: "user", label: "کاربر" }, { value: "admin", label: "مدیر" }]} />
        </Field>
        <Field label="وضعیت">
          <SelectField value={f.filters.isActive} onChange={(v) => f.set("isActive", v)} options={[{ value: "true", label: "فعال" }, { value: "false", label: "مسدود" }]} />
        </Field>
        <DateRangeField label="تاریخ ثبت‌نام" from={f.filters.createdFrom} to={f.filters.createdTo} onChange={(a, b) => f.patch({ createdFrom: a, createdTo: b })} />
        <DateRangeField label="آخرین ورود" from={f.filters.lastLoginFrom} to={f.filters.lastLoginTo} onChange={(a, b) => f.patch({ lastLoginFrom: a, lastLoginTo: b })} />
      </FilterCard>

      <Panel className="rounded-2xl">
        {/* ── Mobile: data cards ── */}
        <MobileList>
          <MobileState loading={q.isPending} error={q.error} empty={rows.length === 0} onRetry={() => q.refetch()}>
            {rows.map((u) => {
              const self = me?._id === u._id;
              return (
                <DataCard
                  key={u._id}
                  thumb={<Avatar user={u} size="lg" />}
                  title={<>{fullName(u)}{self && <span className="ms-1.5 text-[11px] font-medium text-primary">(شما)</span>}</>}
                  subtitle={<Mono fa>{u.phoneNumber ?? "—"}</Mono>}
                  badge={<MapBadge map={ROLE} value={u.role} />}
                  footer={
                    <CardActions>
                      <Button variant="outline" onClick={() => setDrawer(u)}><Eye /> جزئیات</Button>
                      <Button variant="outline" onClick={() => setActivity(u)}><Activity /> رفتار</Button>
                      <Button variant={u.isActive ? "soft-danger" : "soft-success"} disabled={self} onClick={() => setToggle(u)}>
                        {u.isActive ? <Ban /> : <Unlock />} {u.isActive ? "مسدود" : "رفع مسدودی"}
                      </Button>
                    </CardActions>
                  }
                >
                  <CardFields
                    items={[
                      { label: "وضعیت", value: <ActiveBadge active={u.isActive} on="فعال" off="مسدود" /> },
                      { label: "موقعیت", value: u.location?.city ? `${u.location.city}، ${u.location.province ?? ""}` : "—" },
                      { label: "ایمیل", wide: true, value: <span dir="ltr" className="block truncate text-right font-mono text-xs">{u.email ?? "—"}</span> },
                      { label: "عضویت", value: <span className="text-xs">{formatDate(u.createdAt)}</span> },
                      { label: "آخرین ورود", value: <span className="text-xs">{u.lastLogin ? relativeFa(u.lastLogin) : "—"}</span> },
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
              <Th primary>کاربر</Th>
              <Th>موبایل</Th>
              <Th>ایمیل</Th>
              <Th>نقش</Th>
              <Th>وضعیت</Th>
              <Th>موقعیت</Th>
              <Th>عضویت</Th>
              <Th>آخرین ورود</Th>
              <Th>عملیات</Th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isPending ? (
              <TableLoading cols={9} />
            ) : q.error || rows.length === 0 ? (
              <TableEmpty cols={9} error={q.error} onRetry={() => q.refetch()} />
            ) : (
              rows.map((u) => {
                const self = me?._id === u._id;
                return (
                  <TableRow key={u._id}>
                    <Td primary>
                      <div className="flex items-center gap-3">
                        <Avatar user={u} />
                        <div>
                          <div className="whitespace-nowrap font-semibold">{fullName(u)}</div>
                          {self && <span className="text-[11px] text-primary">(شما)</span>}
                        </div>
                      </div>
                    </Td>
                    <Td><Mono fa>{u.phoneNumber ?? "—"}</Mono></Td>
                    <Td><Mono className="text-muted-foreground">{u.email ?? "—"}</Mono></Td>
                    <Td><MapBadge map={ROLE} value={u.role} /></Td>
                    <Td><ActiveBadge active={u.isActive} on="فعال" off="مسدود" /></Td>
                    <Td className="whitespace-nowrap text-xs">
                      {u.location?.city ? `${u.location.city}، ${u.location.province ?? ""}` : "—"}
                    </Td>
                    <Td className="whitespace-nowrap text-xs">{formatDate(u.createdAt)}</Td>
                    <Td className="whitespace-nowrap text-xs">{u.lastLogin ? relativeFa(u.lastLogin) : "—"}</Td>
                    <Td>
                      <RowActions>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button size="icon" variant="ghost" className="h-9 w-9" onClick={() => setDrawer(u)} aria-label="جزئیات">
                              <Eye />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>جزئیات و موقعیت</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button size="icon" variant="ghost" className="h-9 w-9" onClick={() => setActivity(u)} aria-label="رفتار کاربر">
                              <Activity />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>تاریخچه تعاملات</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span>
                              <Button
                                size="icon"
                                variant={u.isActive ? "soft-danger" : "soft-success"}
                                className="h-9 w-9"
                                disabled={self}
                                onClick={() => setToggle(u)}
                                aria-label={u.isActive ? "مسدودسازی" : "رفع مسدودی"}
                              >
                                {u.isActive ? <Ban /> : <Unlock />}
                              </Button>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>{self ? "نمی‌توانید حساب کاربری خودتان را مسدود کنید" : u.isActive ? "مسدود کردن کاربر" : "رفع مسدودی"}</TooltipContent>
                        </Tooltip>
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

      <ConfirmDialog
        open={!!toggle}
        onOpenChange={(v) => !v && setToggle(null)}
        title={toggle?.isActive ? "مسدود کردن کاربر" : "رفع مسدودی کاربر"}
        description={toggle ? `آیا از ${toggle.isActive ? "مسدود کردن" : "فعال‌سازی"} حساب «${fullName(toggle)}» اطمینان دارید؟` : undefined}
        confirmLabel={toggle?.isActive ? "مسدود کن" : "فعال کن"}
        destructive={toggle?.isActive}
        loading={busy}
        onConfirm={doToggle}
      />
      <UserDrawer user={drawer} onClose={() => setDrawer(null)} />
      <InteractionsModal user={activity} onClose={() => setActivity(null)} />
    </div>
  );
}

function UserDrawer({ user, onClose }: { user: User | null; onClose: () => void }) {
  const coords = user?.location?.coordinates;
  return (
    <Sheet open={!!user} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="left" stickyClose className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>پروفایل کاربر</SheetTitle>
          <SheetDescription>اطلاعات حساب، آدرس و موقعیت جغرافیایی</SheetDescription>
        </SheetHeader>
        {user && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-navy-gradient p-4 text-navy-foreground">
              <Avatar user={user} size="lg" />
              <div>
                <div className="text-lg font-bold">{fullName(user)}</div>
                <div className="mt-1 flex gap-1.5">
                  <MapBadge map={ROLE} value={user.role} />
                  <ActiveBadge active={user.isActive} off="مسدود" />
                </div>
              </div>
            </div>
            <div className="rounded-xl border p-3">
              <InfoRow label="شناسه کاربر"><Mono>{user._id}</Mono></InfoRow>
              <InfoRow label="موبایل"><Mono fa>{user.phoneNumber ?? "—"}</Mono></InfoRow>
              <InfoRow label="ایمیل"><Mono>{user.email ?? "—"}</Mono></InfoRow>
              <InfoRow label="تاریخ عضویت">{formatDate(user.createdAt)}</InfoRow>
              <InfoRow label="آخرین ورود">{formatDate(user.lastLogin)}</InfoRow>
            </div>
            <div className="rounded-xl border p-3">
              <div className="mb-1 flex items-center gap-2 text-sm font-bold">
                <MapPin className="h-4 w-4 text-primary" /> آدرس
              </div>
              <InfoRow label="استان / شهر">{user.location?.province ?? "—"} / {user.location?.city ?? "—"}</InfoRow>
              <InfoRow label="آدرس">{user.address ?? "—"}</InfoRow>
              <InfoRow label="کد پستی"><Mono fa>{user.postalCode ?? "—"}</Mono></InfoRow>
              <InfoRow label="مختصات جغرافیایی">
                <Mono fa>{coords ? `[${coords[0]}, ${coords[1]}]` : "—"}</Mono>
              </InfoRow>
              <p className="mt-1 text-[11px] text-muted-foreground">ترتیب مختصات: [طول جغرافیایی، عرض جغرافیایی]</p>
            </div>
            <MapEmbed lat={coords?.[1]} lng={coords?.[0]} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

const DEVICE_ICON = { mobile: Smartphone, tablet: Tablet, desktop: Monitor } as const;

function InteractionsModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const q = useAdminQuery<Interaction[]>(user ? `/api/interactions/admin/user/${user._id}` : null, { limit: 50 });
  const items = q.data?.data ?? [];
  const totalWeight = items.reduce((s, i) => s + (i.weight ?? 0), 0);
  return (
    <Dialog open={!!user} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>رفتار و تعاملات کاربر — {fullName(user)}</DialogTitle>
          <DialogDescription>
            {formatNumber(items.length)} تعامل اخیر · مجموع امتیاز وزنی: {formatNumber(totalWeight)}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(INTERACTION_ACTION).map(([k, v]) => (
            <ToneBadge key={k} tone={v.tone}>
              {v.label} · وزن {formatNumber(v.weight)}
            </ToneBadge>
          ))}
        </div>
        {q.isPending ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">تعاملی برای این کاربر ثبت نشده است</p>
        ) : (
          <ol className="relative space-y-3 border-s-2 border-border ps-5">
            {items.map((it) => {
              const a = INTERACTION_ACTION[it.action] ?? { label: it.action, tone: "neutral" as const, weight: it.weight };
              const DIcon = DEVICE_ICON[it.metadata?.deviceType ?? "desktop"] ?? Monitor;
              return (
                <li key={it._id} className="relative">
                  <span className="absolute -start-[27px] top-3 h-3 w-3 rounded-full border-2 border-card bg-primary" />
                  <div className="rounded-lg border bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <ToneBadge tone={a.tone}>{a.label} (+{formatNumber(it.weight)})</ToneBadge>
                      <span className="flex-1 truncate text-sm font-semibold">{it.productId?.title ?? "محصول حذف‌شده"}</span>
                      <span className="text-xs text-muted-foreground">{formatDate(it.createdAt)}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {it.productId && <span>{formatPrice(it.productId.price)}</span>}
                      {it.productId?.slug && <span className="ltr-nums">/{it.productId.slug}</span>}
                      <span className="flex items-center gap-1">
                        <DIcon className="h-3.5 w-3.5" /> {DEVICE[it.metadata?.deviceType ?? ""] ?? "—"}
                      </span>
                      {it.metadata?.timeSpent !== undefined && <span>{formatNumber(it.metadata.timeSpent)} ثانیه</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}
