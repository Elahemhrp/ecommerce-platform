import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, CheckCheck, Headset, Lock, Mail, Send, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { CardActions, CardFields, CellRow, DataCard, DesktopTable, MobileList, MobileState, Pill, RowActions, Td, Th } from "@/components/admin/DataTable";
import { Avatar, ConfirmDialog, Mono, PageHeader, Panel, Spinner, TableEmpty, TableLoading } from "@/components/admin/common";
import { DateRangeField, Field, FilterCard, SearchInput, SelectField, mapOptions } from "@/components/admin/fields";
import { useAdminQuery, useFilters, useInvalidateAdmin, useValidParams } from "@/components/admin/hooks";
import { MapBadge, ToneBadge } from "@/components/admin/StatusBadge";
import { OrderDetailModal } from "@/components/admin/OrderDetailModal";
import { toastError, toastSuccess } from "@/components/admin/notify";
import { api } from "@/lib/admin/api";
import { formatDate, formatNumber, formatPhone, fullName, isObjectId, isPositiveInt, relativeFa } from "@/lib/admin/format";
import { TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS } from "@/lib/admin/labels";
import { countActiveFilters, validateRanges } from "@/lib/admin/query";
import type { Ticket } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/support")({
  head: () => ({
    meta: [
      { title: "پشتیبانی و تیکت‌ها | پنل فروشگاه" },
      { name: "description", content: "میز خدمت پشتیبانی: گفتگو با مشتریان، پاسخ و بستن تیکت‌ها." },
      { property: "og:title", content: "پشتیبانی و تیکت‌ها | پنل فروشگاه" },
      { property: "og:description", content: "میز خدمت پشتیبانی: گفتگو با مشتریان، پاسخ و بستن تیکت‌ها." },
    ],
  }),
  component: SupportPage,
});

const INITIAL = { search: "", status: "", priority: "", category: "", userId: "", orderId: "", createdFrom: "", createdTo: "", sort: "updated" };

function SupportPage() {
  const f = useFilters(INITIAL);
  const errors = validateRanges([{ kind: "date", from: f.filters.createdFrom, to: f.filters.createdTo, label: "تاریخ ثبت" }]);
  if (f.filters.orderId && !isPositiveInt(f.filters.orderId)) errors.push("شماره سفارش باید عدد صحیح مثبت باشد.");
  if (f.filters.userId && !isObjectId(f.filters.userId)) errors.push("شناسه کاربر باید ۲۴ کاراکتر هگزادسیمال باشد.");
  const params = useValidParams({ ...f.filters, page: f.page, limit: f.limit }, errors);
  const q = useAdminQuery<Ticket[]>("/api/support/admin/all", params);
  const rows = q.data?.data ?? [];
  const [openId, setOpenId] = useState<number | null>(null);
  const [orderId, setOrderId] = useState<number | null>(null);

  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader title="پشتیبانی مشتریان" description="تیکت‌ها، گفتگوها و پاسخ‌گویی" icon={<Headset className="h-5 w-5" />} />
      <FilterCard
        activeCount={countActiveFilters(f.filters, ["sort"])}
        onReset={f.reset}
        errors={errors}
        search={<SearchInput value={f.filters.search} onChange={(v) => f.set("search", v)} placeholder="جستجو در موضوع تیکت…" />}
        extra={
          <SelectField className="w-40" allLabel={false} value={f.filters.sort} onChange={(v) => f.set("sort", v)}
            options={[{ value: "updated", label: "آخرین فعالیت" }, { value: "newest", label: "جدیدترین" }, { value: "oldest", label: "قدیمی‌ترین" }, { value: "priority", label: "اولویت" }]} />
        }
      >
        <Field label="وضعیت"><SelectField value={f.filters.status} onChange={(v) => f.set("status", v)} options={mapOptions(TICKET_STATUS)} /></Field>
        <Field label="اولویت"><SelectField value={f.filters.priority} onChange={(v) => f.set("priority", v)} options={mapOptions(TICKET_PRIORITY)} /></Field>
        <Field label="دسته"><SelectField value={f.filters.category} onChange={(v) => f.set("category", v)} options={mapOptions(TICKET_CATEGORY)} /></Field>
        <Field label="شماره سفارش"><Input className="bg-card" inputMode="numeric" value={f.filters.orderId} onChange={(e) => f.set("orderId", e.target.value)} /></Field>
        <Field label="شناسه کاربر"><Input className="bg-card font-mono" dir="ltr" value={f.filters.userId} onChange={(e) => f.set("userId", e.target.value.trim())} /></Field>
        <DateRangeField label="تاریخ ثبت" from={f.filters.createdFrom} to={f.filters.createdTo} onChange={(a, b) => f.patch({ createdFrom: a, createdTo: b })} />
      </FilterCard>
      <Panel className="rounded-2xl">
        {/* ── Mobile: data cards ── */}
        <MobileList>
          <MobileState loading={q.isPending} error={q.error} empty={rows.length === 0} onRetry={() => q.refetch()}>
            {rows.map((t) => (
              <DataCard
                key={t.id}
                onClick={() => setOpenId(t.id)}
                title={t.subject}
                subtitle={<>تیکت <Mono fa>#{t.id}</Mono> · {fullName(t.user)}</>}
                badge={<MapBadge map={TICKET_STATUS} value={t.status} />}
                footer={
                  <CardActions>
                    <Button variant="outline" onClick={() => setOpenId(t.id)}><Headset /> مشاهده و پاسخ</Button>
                  </CardActions>
                }
              >
                <CardFields
                  items={[
                    { label: "اولویت", value: <MapBadge map={TICKET_PRIORITY} value={t.priority} /> },
                    { label: "دسته", value: TICKET_CATEGORY[t.category] ?? t.category },
                    { label: "پیام‌ها", value: (
                      <span className="inline-flex items-center gap-1.5">
                        {formatNumber(t.messageCount ?? 0)}
                        {(t.unreadCount ?? 0) > 0 && <Pill tone="danger" className="px-2 py-0.5 text-[10px]">{formatNumber(t.unreadCount)} خوانده‌نشده</Pill>}
                      </span>
                    ) },
                    { label: "سفارش", value: t.orderId ? (
                      <button className="text-primary hover:underline" onClick={(e) => { e.stopPropagation(); setOrderId(t.orderId!); }}><Mono fa>#{t.orderId}</Mono></button>
                    ) : "—" },
                    { label: "آخرین فعالیت", value: <span className="text-xs">{relativeFa(t.updatedAt)}</span>, wide: true },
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
              <Th>تیکت</Th>
              <Th primary>موضوع</Th>
              <Th>مشتری</Th>
              <Th>دسته</Th>
              <Th>اولویت</Th>
              <Th>وضعیت</Th>
              <Th>سفارش</Th>
              <Th>پیام‌ها</Th>
              <Th>آخرین فعالیت</Th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isPending ? (
              <TableLoading cols={9} />
            ) : q.error || rows.length === 0 ? (
              <TableEmpty cols={9} error={q.error} onRetry={() => q.refetch()} />
            ) : (
              rows.map((t) => (
                <TableRow key={t.id} className="cursor-pointer" onClick={() => setOpenId(t.id)}>
                  <Td><Mono fa className="font-bold">#{t.id}</Mono></Td>
                  <Td primary className="min-w-56 font-medium">
                    {t.subject}
                    {(t.unreadCount ?? 0) > 0 && <ToneBadge tone="danger" className="ms-2">{formatNumber(t.unreadCount)} خوانده‌نشده</ToneBadge>}
                  </Td>
                  <Td>
                    <div className="whitespace-nowrap">{fullName(t.user)}</div>
                    <Mono fa className="text-muted-foreground">{t.user?.phoneNumber ?? "—"}</Mono>
                  </Td>
                  <Td className="whitespace-nowrap text-xs">{TICKET_CATEGORY[t.category] ?? t.category}</Td>
                  <Td><MapBadge map={TICKET_PRIORITY} value={t.priority} /></Td>
                  <Td><MapBadge map={TICKET_STATUS} value={t.status} /></Td>
                  <Td>{t.orderId ? <button className="text-primary hover:underline" onClick={(e) => { e.stopPropagation(); setOrderId(t.orderId!); }}><Mono fa>#{t.orderId}</Mono></button> : "—"}</Td>
                  <Td>{formatNumber(t.messageCount ?? 0)}</Td>
                  <Td className="whitespace-nowrap text-xs">{relativeFa(t.updatedAt)}</Td>
                </TableRow>
              ))
            )}
          </TableBody>
        </DesktopTable>
        <AdminPagination pagination={q.data?.pagination} limit={f.limit} onPageChange={f.setPage} onLimitChange={f.setLimit} />
      </Panel>
      <TicketDrawer ticketId={openId} onClose={() => setOpenId(null)} onOpenOrder={setOrderId} />
      <OrderDetailModal orderId={orderId} onClose={() => setOrderId(null)} />
    </div>
  );
}

function TicketDrawer({ ticketId, onClose, onOpenOrder }: { ticketId: number | null; onClose: () => void; onOpenOrder: (id: number) => void }) {
  const q = useAdminQuery<Ticket>(ticketId ? `/api/support/admin/${ticketId}` : null);
  const t = q.data?.data && q.data.data.id === ticketId ? q.data.data : null;
  const invalidate = useInvalidateAdmin();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => setText(""), [ticketId]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [t?.messages?.length]);
  // Opening the ticket marks user messages as read on the backend → refresh list badges.
  useEffect(() => {
    if (t) void invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t?.id]);

  const closed = t?.status === "closed";

  async function reply() {
    if (!t) return;
    const body = text.trim();
    if (body.length < 1 || body.length > 5000) return;
    setSending(true);
    try {
      const res = await api.post(`/api/support/admin/${t.id}/reply`, { text: body });
      toastSuccess(res.message || "پاسخ ارسال شد");
      setText("");
      await invalidate();
    } catch (e) {
      toastError(e);
    } finally {
      setSending(false);
    }
  }
  async function closeTicket() {
    if (!t) return;
    setClosing(true);
    try {
      const res = await api.patch(`/api/support/admin/${t.id}/close`);
      toastSuccess(res.message || "تیکت بسته شد");
      await invalidate();
      setCloseOpen(false);
    } catch (e) {
      toastError(e);
    } finally {
      setClosing(false);
    }
  }

  return (
    <Sheet open={ticketId !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="left" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl [&>button]:z-10 [&>button]:text-navy-foreground">
        <SheetHeader className="border-b bg-navy-gradient p-4 pe-12 text-navy-foreground">
          <SheetTitle className="text-start text-navy-foreground">
            {t ? <>تیکت <Mono fa className="text-base">#{t.id}</Mono> — {t.subject}</> : "در حال بارگذاری…"}
          </SheetTitle>
          <SheetDescription className="text-start text-navy-muted">
            {t ? `ثبت: ${formatDate(t.createdAt)}${t.closedAt ? ` · بسته‌شده: ${formatDate(t.closedAt)}` : ""}` : ""}
          </SheetDescription>
          {t && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <MapBadge map={TICKET_STATUS} value={t.status} />
              <MapBadge map={TICKET_PRIORITY} value={t.priority} />
              <ToneBadge tone="neutral">{TICKET_CATEGORY[t.category]}</ToneBadge>
              {t.orderId && (
                <button onClick={() => onOpenOrder(t.orderId!)} className="inline-flex items-center gap-1 rounded-md bg-gold/20 px-2 py-0.5 text-xs text-gold-soft hover:bg-gold/30">
                  <ShoppingBag className="h-3 w-3" /> سفارش #{formatNumber(t.orderId)}
                </button>
              )}
            </div>
          )}
        </SheetHeader>

        {t?.user && (
          <div className="flex items-center gap-3 border-b bg-muted/40 px-4 py-3 text-sm">
            <Avatar user={t.user} />
            <div className="flex-1">
              <div className="font-semibold">{fullName(t.user)}</div>
              <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                <Mono fa>{t.user.phoneNumber}</Mono>
                <span className="flex items-center gap-1"><Mail className="h-3 w-3" /><Mono>{t.user.email}</Mono></span>
              </div>
            </div>
          </div>
        )}

        <div className="scrollbar-right min-h-0 flex-1 space-y-3 overflow-y-auto bg-background p-4">
          {!t ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : (
            (t.messages ?? []).map((m) => {
              const admin = m.senderRole === "admin";
              return (
                <div key={m.id} className={cn("flex", admin ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-7 shadow-sm", admin ? "rounded-bl-sm bg-navy text-navy-foreground" : "rounded-br-sm border bg-card")}>
                    <div className={cn("mb-0.5 text-[11px] font-bold", admin ? "text-gold" : "text-accent-foreground")}>{admin ? "پشتیبانی" : fullName(t.user)}</div>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    <div className={cn("mt-1 flex items-center justify-end gap-1 text-[10px]", admin ? "text-navy-muted" : "text-muted-foreground")}>
                      {formatDate(m.createdAt)}
                      {m.isRead ? <CheckCheck className="h-3.5 w-3.5 text-info" aria-label="خوانده شد" /> : <Check className="h-3.5 w-3.5" aria-label="ارسال شد" />}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {t && (
          <div className="space-y-2 border-t bg-card p-3">
            {closed ? (
              <div className="flex items-center justify-center gap-2 rounded-lg bg-muted py-3 text-sm text-muted-foreground">
                <Lock className="h-4 w-4" /> این تیکت بسته شده و امکان پاسخ وجود ندارد.
              </div>
            ) : (
              <>
                <Textarea
                  value={text}
                  maxLength={5000}
                  rows={3}
                  placeholder="پاسخ خود را بنویسید…"
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void reply();
                  }}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted-foreground">{formatNumber(text.length)} / {formatNumber(5000)}</span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setCloseOpen(true)}><Lock /> بستن تیکت</Button>
                    <Button variant="gold" size="sm" disabled={sending || !text.trim()} onClick={reply}>
                      {sending ? <Spinner /> : <Send className="rtl:-scale-x-100" />} ارسال پاسخ
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
        <ConfirmDialog open={closeOpen} onOpenChange={setCloseOpen} title="بستن تیکت" description="پس از بستن، امکان ارسال پاسخ جدید وجود ندارد." confirmLabel="بستن تیکت" destructive={false} loading={closing} onConfirm={closeTicket} />
      </SheetContent>
    </Sheet>
  );
}
