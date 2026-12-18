import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Boxes,
  Database,
  FileCode2,
  FileText,
  Gauge,
  Headset,
  ImageOff,
  Server,
  LayoutDashboard,
  MessageSquareText,
  RefreshCw,
  ShoppingBag,
  Star,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, Panel, Spinner } from "@/components/admin/common";
import { useAdminQuery } from "@/components/admin/hooks";
import { api, apiText, normalizePagination } from "@/lib/admin/api";
import { cn } from "@/lib/utils";
import { formatNumber, formatPrice } from "@/lib/admin/format";
import { ORDER_STATUS } from "@/lib/admin/labels";
import type { Order, Product, TopProduct } from "@/lib/admin/types";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "داشبورد مدیریت | پنل فروشگاه" },
      { name: "description", content: "نمای کلی فروش، سفارش‌ها، کاربران و سلامت سرور فروشگاه." },
      { property: "og:title", content: "داشبورد مدیریت | پنل فروشگاه" },
      { property: "og:description", content: "نمای کلی فروش، سفارش‌ها، کاربران و سلامت سرور فروشگاه." },
    ],
  }),
  component: Dashboard,
});

function useCount(path: string, params: Record<string, string | number> = {}) {
  const q = useAdminQuery<unknown[]>(path, { ...params, limit: 1 });
  return { value: q.data ? normalizePagination(q.data.pagination).total : null, loading: q.isPending };
}

const STATUS_COLORS: Record<string, string> = {
  pending: "var(--warning)",
  processing: "var(--info)",
  shipped: "var(--navy-2)",
  delivered: "var(--success)",
  cancelled: "var(--danger)",
};

function Dashboard() {
  const users = useCount("/api/users/admin/all");
  const pendingReviews = useCount("/api/reviews/admin/all", { status: "pending" });
  const pendingTickets = useCount("/api/support/admin/all", { status: "pending" });
  const openTickets = useCount("/api/support/admin/all", { status: "open" });
  const byStatus = {
    pending: useCount("/api/orders/admin/all", { status: "pending" }),
    processing: useCount("/api/orders/admin/all", { status: "processing" }),
    shipped: useCount("/api/orders/admin/all", { status: "shipped" }),
    delivered: useCount("/api/orders/admin/all", { status: "delivered" }),
    cancelled: useCount("/api/orders/admin/all", { status: "cancelled" }),
  };
  const filters = useAdminQuery<{ stock?: { inStock: number; outOfStock: number }; inStockCount?: number; outOfStockCount?: number; total?: number; totalProducts?: number }>("/api/products/filters");
  const paid = useAdminQuery<Order[]>("/api/orders/admin/all", { paymentStatus: "success", limit: 100, sort: "newest" });
  const recent = useAdminQuery<Order[]>("/api/orders/admin/all", { limit: 100, sort: "newest" });
  const top = useAdminQuery<TopProduct[]>("/api/interactions/top-products", { limit: 10 });
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null);

  const stock = filters.data?.data?.stock ?? {
    inStock: filters.data?.data?.inStockCount ?? 0,
    // بک‌اند totalProducts و inStockCount می‌دهد؛ ناموجود = کل − موجود.
    outOfStock:
      filters.data?.data?.outOfStockCount ??
      Math.max(0, (filters.data?.data?.totalProducts ?? filters.data?.data?.total ?? 0) - (filters.data?.data?.inStockCount ?? 0)),
  };
  const revenue = (paid.data?.data ?? []).reduce((s, o) => s + Number(o.finalAmount || 0), 0);
  const paidTotal = paid.data ? normalizePagination(paid.data.pagination).total : 0;
  const totalOrders = Object.values(byStatus).reduce((s, v) => s + (v.value ?? 0), 0);

  const timeline = useMemo(() => {
    const days = 30;
    const map = new Map<string, { date: string; label: string; revenue: number; orders: number }>();
    const fmt = new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric" });
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      map.set(key, { date: key, label: fmt.format(d), revenue: 0, orders: 0 });
    }
    for (const o of recent.data?.data ?? []) {
      const k = String(o.createdAt).slice(0, 10);
      const e = map.get(k);
      if (!e) continue;
      e.orders += 1;
      if (o.paymentStatus === "success") e.revenue += Number(o.finalAmount || 0);
    }
    return [...map.values()];
  }, [recent.data]);

  const pieData = Object.entries(byStatus).map(([k, v]) => ({ key: k, name: ORDER_STATUS[k].label, value: v.value ?? 0 }));
  const topData = (top.data?.data ?? []).map((t) => ({
    id: t.productId,
    name: t.details?.title ?? t.productId,
    score: t.score,
    interactionCount: t.interactionCount,
  }));
  const maxScore = Math.max(1, ...topData.map((t) => Number(t.score) || 0));

  return (
    <div className="space-y-5 animate-fade-up">
      <PageHeader title="داشبورد و پایش سیستم" description="نمای کلی عملکرد فروشگاه در یک نگاه" icon={<LayoutDashboard className="h-5 w-5" />} />

      {/* Featured revenue card */}
      <Kpi icon={Wallet} title="درآمد سفارش‌های پرداخت‌شده" value={paid.isPending ? null : formatPrice(revenue)} hint={`از ${formatNumber(Math.min(paidTotal, 100))} سفارش موفق اخیر (کل: ${formatNumber(paidTotal)})`} featured />

      {/* 2-column on mobile, 3-column on desktop */}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3">
        <Kpi icon={Users} title="کل کاربران" value={users.value === null ? null : formatNumber(users.value)} hint="ثبت‌نام‌شده در فروشگاه" to="/admin/users" tone="info" />
        <Kpi
          icon={Boxes}
          title="محصولات"
          value={filters.isPending ? null : `${formatNumber(stock.inStock)} موجود`}
          hint={`${formatNumber(stock.outOfStock)} محصول ناموجود`}
          to="/admin/products"
          tone={stock.outOfStock > 0 ? "warning" : "success"}
        />
        <Kpi icon={ShoppingBag} title="کل سفارش‌ها" value={formatNumber(totalOrders)} hint={`${formatNumber(byStatus.processing.value ?? 0)} در حال پردازش`} to="/admin/orders" tone="success" />
        <Kpi icon={MessageSquareText} title="نظرات در انتظار بررسی" value={pendingReviews.value === null ? null : formatNumber(pendingReviews.value)} hint="نیازمند تایید یا رد" to="/admin/reviews" tone="warning" />
        <Kpi
          icon={Headset}
          title="تیکت‌های باز / در انتظار"
          value={pendingTickets.value === null || openTickets.value === null ? null : `${formatNumber(openTickets.value)} / ${formatNumber(pendingTickets.value)}`}
          hint="باز / در انتظار پاسخ"
          to="/admin/support"
          tone="warning"
        />
        <div className="col-span-2 rounded-2xl border bg-card p-4 text-right shadow-sm sm:p-5 lg:col-span-1">
          <div className="mb-3 text-sm font-semibold text-muted-foreground">سفارش‌ها به تفکیک وضعیت</div>
          <div className="flex h-3 overflow-hidden rounded-full bg-muted">
            {pieData.map((p) => (
              <div key={p.key} style={{ width: `${totalOrders ? (p.value / totalOrders) * 100 : 0}%`, background: STATUS_COLORS[p.key] }} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
            {pieData.map((p) => (
              <span key={p.key} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLORS[p.key] }} />
                {p.name}: <b>{formatNumber(p.value)}</b>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-3">
        <Panel className="flex h-full min-w-0 flex-col justify-between p-4 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold">
              <TrendingUp className="h-4 w-4 text-primary" /> روند درآمد و سفارش‌ها (۳۰ روز اخیر)
            </h2>
          </div>
          <div className="relative h-72 xl:h-auto xl:min-h-72 xl:flex-1" dir="ltr">
            {recent.isPending ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <div className="absolute inset-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeline} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="ord" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} interval={4} reversed />
                    <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(v) => `${formatNumber(Math.round(v / 1_000_000))}M`} width={48} />
                    <YAxis yAxisId="o" orientation="left" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} allowDecimals={false} width={28} />
                    <Tooltip content={<ChartTip />} />
                    <Area yAxisId="r" type="monotone" dataKey="revenue" name="درآمد" stroke="var(--chart-1)" strokeWidth={2} fill="url(#rev)" />
                    <Area yAxisId="o" type="monotone" dataKey="orders" name="سفارش" stroke="var(--chart-2)" strokeWidth={2} fill="url(#ord)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </Panel>

        <Panel className="flex h-full flex-col justify-between p-4">
          <h2 className="mb-2 font-bold">سهم وضعیت سفارش‌ها</h2>
          <div className="relative h-56 xl:h-auto xl:min-h-56 xl:flex-1" dir="ltr">
            <div className="absolute inset-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                    {pieData.map((p) => (
                      <Cell key={p.key} fill={STATUS_COLORS[p.key]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="text-center text-sm text-muted-foreground">
            مجموع: <b className="text-foreground">{formatNumber(totalOrders)}</b> سفارش
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-3">
        <Panel className="flex h-full min-w-0 flex-col p-4 sm:p-5 xl:col-span-2">
          <div className="mb-4">
            <h2 className="flex items-center gap-2 font-bold">
              <Trophy className="h-4 w-4 text-primary" /> محبوب‌ترین محصولات
            </h2>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">امتیاز = مجموع وزن تعاملات (بازدید ۱، کلیک ۲، سبد ۳، علاقه‌مندی ۴، خرید ۵)</p>
          </div>

          {top.isPending ? (
            <div className="grid flex-1 auto-rows-fr grid-cols-1 gap-2">
              {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} className="min-h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : topData.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed py-16 text-sm text-muted-foreground">هنوز تعاملی برای محصولات ثبت نشده است.</div>
          ) : (
            <ol className="grid min-w-0 flex-1 auto-rows-fr grid-cols-1 gap-2">
              {topData.map((t, i) => {
                const featured = i < 3;
                const pct = Math.max(4, Math.round(((Number(t.score) || 0) / maxScore) * 100));
                return (
                  <li key={t.id ?? i} className="min-h-14 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelected({ id: t.id, name: t.name })}
                      aria-label={`مشاهده محصول ${t.name}`}
                      className={cn(
                        "group flex h-full min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2 text-right transition-all duration-300 ease-out",
                        "hover:-translate-y-0.5 hover:border-gold/60 hover:bg-gold/10 hover:shadow-elegant",
                        "active:scale-[0.98] active:border-gold/60 active:bg-gold/10",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none motion-reduce:transition-none",
                        featured ? "border-gold/30 bg-gold/5" : "bg-muted/30",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold transition-all duration-300 group-hover:scale-110 group-active:scale-110",
                          featured ? "bg-gold-gradient text-primary-foreground shadow-gold" : "bg-muted text-muted-foreground group-hover:bg-gold-gradient group-hover:text-primary-foreground group-active:bg-gold-gradient group-active:text-primary-foreground",
                        )}
                      >
                        {formatNumber(i + 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="line-clamp-2 min-w-0 break-words text-sm font-semibold transition-colors duration-300 group-hover:text-primary group-active:text-primary sm:line-clamp-1">{t.name}</span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">{formatNumber(t.interactionCount)} تعامل</span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted transition-all duration-300 group-hover:h-2.5 group-active:h-2.5">
                          <div
                            className={cn(
                              "relative h-full overflow-hidden rounded-full transition-all duration-500",
                              featured ? "bg-gold-gradient group-hover:brightness-110 group-active:brightness-110" : "bg-navy/35 group-hover:bg-gold-gradient group-active:bg-gold-gradient",
                            )}
                            style={{ width: `${pct}%` }}
                          >
                            <span
                              aria-hidden
                              className="absolute inset-0 translate-x-full bg-gradient-to-r from-transparent via-white/60 to-transparent transition-transform duration-700 ease-out group-hover:-translate-x-full group-active:-translate-x-full motion-reduce:hidden"
                            />
                          </div>
                        </div>
                      </div>
                      <div className="w-12 shrink-0 text-center leading-tight">
                        <div className="text-base font-extrabold tabular-nums transition-colors duration-300 group-hover:text-primary group-active:text-primary">{formatNumber(t.score)}</div>
                        <div className="text-[10px] text-muted-foreground">امتیاز</div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>
        <SystemHealth />
      </div>

      <ProductQuickView selected={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function ProductQuickView({ selected, onClose }: { selected: { id: string; name: string } | null; onClose: () => void }) {
  const id = selected?.id ?? null;
  const q = useAdminQuery<Product>(id ? `/api/products/${encodeURIComponent(id)}` : null);
  const p = q.data?.data && q.data.data._id === id ? q.data.data : null;
  const loading = !!id && !p && !q.isError;
  const category = p && typeof p.categoryId === "object" ? p.categoryId.title : null;

  return (
    <Dialog open={!!selected} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-right">
          <DialogTitle className="leading-7">{p?.title ?? selected?.name}</DialogTitle>
          <DialogDescription>مشخصات محصول</DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="aspect-video w-full rounded-xl" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : !p ? (
          <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">این محصول پیدا نشد؛ ممکن است حذف شده باشد.</div>
        ) : (
          <div className="scrollbar-right max-h-[60vh] space-y-4 overflow-y-auto pe-1">
            {p.images?.[0] ? (
              <img src={p.images[0]} alt={p.title} className="aspect-video w-full rounded-xl border object-cover" />
            ) : (
              <div className="flex aspect-video w-full items-center justify-center rounded-xl border bg-muted text-muted-foreground">
                <ImageOff className="h-8 w-8" />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xl font-extrabold text-primary">{formatPrice(p.price)}</div>
              <span className={cn("rounded-full px-3 py-1 text-xs font-bold", p.stock > 0 ? "bg-success-soft text-success-strong" : "bg-danger-soft text-danger-strong")}>
                {p.stock > 0 ? `${formatNumber(p.stock)} عدد موجود` : "ناموجود"}
              </span>
            </div>

            <div className="rounded-xl border px-3">
              {category && <QuickRow label="دسته‌بندی">{category}</QuickRow>}
              <QuickRow label="بازدید">{formatNumber(p.viewCount ?? 0)}</QuickRow>
              <QuickRow label="تعداد خرید">{formatNumber(p.purchaseCount ?? 0)}</QuickRow>
              <QuickRow label="امتیاز کاربران">
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                  {formatNumber(p.averageRating ?? 0)} ({formatNumber(p.reviewCount ?? 0)} نظر)
                </span>
              </QuickRow>
            </div>

            {p.description && <p className="line-clamp-4 text-sm leading-7 text-muted-foreground">{p.description}</p>}

            {p.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {p.tags.map((t) => (
                  <span key={t} className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-start">
          <Button asChild>
            <Link to="/admin/products">رفتن به مدیریت محصولات</Link>
          </Button>
          <Button variant="outline" onClick={onClose}>
            بستن
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function QuickRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-dashed py-2.5 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{children}</span>
    </div>
  );
}

function ChartTip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; dataKey: string; payload: Record<string, unknown> }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div dir="rtl" className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      {label && <div className="mb-1 font-bold">{label}</div>}
      {!label && payload[0]?.payload?.name ? <div className="mb-1 max-w-56 font-bold">{String(payload[0].payload.name)}</div> : null}
      {payload.map((p) => (
        <div key={p.dataKey} className="flex justify-between gap-4">
          <span className="text-muted-foreground">{p.name}</span>
          <b>{p.dataKey === "revenue" ? formatPrice(p.value) : formatNumber(p.value)}</b>
        </div>
      ))}
      {payload[0]?.payload?.interactionCount !== undefined && (
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">تعداد تعامل</span>
          <b>{formatNumber(payload[0].payload.interactionCount)}</b>
        </div>
      )}
    </div>
  );
}

type KpiTone = "success" | "warning" | "info";
const KPI_TONE: Record<KpiTone, { icon: string; hint: string }> = {
  success: { icon: "bg-success-soft text-success-strong", hint: "text-success-strong" },
  warning: { icon: "bg-warning-soft text-warning-strong", hint: "text-warning-strong" },
  info: { icon: "bg-info-soft text-info-strong", hint: "text-info-strong" },
};

function Kpi({
  icon: Icon,
  title,
  value,
  hint,
  to,
  featured,
  tone = "info",
}: {
  icon: typeof Users;
  title: string;
  value: string | null;
  hint?: string;
  to?: "/admin/users" | "/admin/products" | "/admin/orders" | "/admin/reviews" | "/admin/support";
  featured?: boolean;
  tone?: KpiTone;
}) {
  const t = KPI_TONE[tone];
  const body = featured ? (
    <div className="relative overflow-hidden rounded-2xl bg-navy-gradient p-5 text-right text-white shadow-lg">
      {/* subtle decorative pattern */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{ backgroundImage: "radial-gradient(circle at 1px 1px, var(--gold) 1px, transparent 0)", backgroundSize: "20px 20px" }}
      />
      <div aria-hidden className="pointer-events-none absolute -bottom-10 -start-10 h-36 w-36 rounded-full bg-gold/15 blur-2xl" />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-navy-muted">{title}</div>
          <div className="mt-3 text-2xl font-extrabold leading-tight sm:text-3xl">{value === null ? <Skeleton className="h-9 w-48 bg-white/10" /> : value}</div>
          {hint && <div className="mt-2 text-xs text-navy-muted">{hint}</div>}
        </div>
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold-gradient text-primary-foreground shadow-gold">
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </div>
  ) : (
    <div className="group flex h-full min-h-[8.5rem] flex-col justify-between rounded-2xl border bg-card p-4 text-right shadow-sm transition hover:shadow-elegant sm:p-5">
      {/* icon badge top-right, number centre-right, status subtitle bottom */}
      <div className="flex items-start justify-between gap-2">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", t.icon)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 min-w-0">
        <div className="text-xs font-semibold text-muted-foreground">{title}</div>
        <div className="mt-1 text-xl font-extrabold leading-tight sm:text-2xl">{value === null ? <Skeleton className="h-7 w-24" /> : value}</div>
        {hint && <div className={cn("mt-1.5 text-[11px] font-medium", t.hint)}>{hint}</div>}
      </div>
    </div>
  );
  return to ? <Link to={to} className="block h-full">{body}</Link> : body;
}

function SystemHealth() {
  const health = useQuery({
    queryKey: ["admin", "health-widget"],
    queryFn: async () => {
      const t = performance.now();
      try {
        const res = await api.get<{ services?: Record<string, string>; uptime?: number }>("/api/health");
        return { ok: true, data: res.data, latency: Math.round(performance.now() - t) };
      } catch {
        return { ok: false, data: undefined, latency: Math.round(performance.now() - t) };
      }
    },
    refetchInterval: 30000,
  });
  const [preview, setPreview] = useState<{ title: string; path: string; note: string } | null>(null);
  const doc = useQuery({
    queryKey: ["admin", "seo-doc", preview?.path],
    enabled: !!preview,
    queryFn: () => apiText(preview!.path),
  });

  // Translate the raw technical check into three plain-language statuses.
  const h = health.data;
  const services = h?.data?.services;
  const serverOk = !!h?.ok;
  const dbOk = serverOk && (!services || (services.mysql ?? "connected") === "connected" && (services.mongodb ?? "connected") === "connected");
  const speedOk = serverOk && (!services || (services.redis ?? "connected") === "connected") && h!.latency < 2000;
  const allOk = serverOk && dbOk && speedOk;
  const loading = health.isPending;

  const checks = [
    { icon: Server, title: "ارتباط با سرور اصلی", ok: serverOk, good: "متصل و پایدار", bad: "قطع یا ناپایدار" },
    { icon: Database, title: "پایگاه داده فروشگاه", ok: dbOk, good: "فعال و ایمن", bad: "نیازمند بررسی" },
    { icon: Gauge, title: "سرعت بارگذاری و حافظه کش", ok: speedOk, good: "بهینه و سریع", bad: "کند یا نیازمند بررسی" },
  ];

  const seoTools = [
    {
      icon: FileCode2,
      title: "نقشه سایت گوگل",
      subtitle: "معرفی خودکار تمام محصولات و صفحات فروشگاه به موتور جستجوی گوگل",
      button: "مشاهده نقشه سایت",
      path: "/sitemap.xml",
    },
    {
      icon: FileText,
      title: "فایل راهنمای ربات‌های جستجوگر",
      subtitle: "تنظیمات استاندارد برای بررسی بهینه صفحات سایت توسط گوگل",
      button: "مشاهده فایل راهنما",
      path: "/robots.txt",
    },
  ];

  return (
    <Panel className="flex h-full flex-col justify-between rounded-2xl p-4 text-right sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Activity className="h-4 w-4 text-primary" /> سلامت سیستم و سئو
        </h2>
        <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full" onClick={() => health.refetch()} aria-label="بررسی مجدد">
          {health.isFetching ? <Spinner /> : <RefreshCw />}
        </Button>
      </div>

      {/* Overall banner */}
      <div className={cn("rounded-2xl border p-4", loading ? "bg-muted" : allOk ? "border-success/30 bg-success-soft" : "border-warning/30 bg-warning-soft")}>
        <div className="flex items-start gap-3">
          <span className="relative mt-1.5 flex h-3 w-3 shrink-0">
            {!loading && <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60", allOk ? "bg-success" : "bg-warning")} />}
            <span className={cn("relative inline-flex h-3 w-3 rounded-full", loading ? "bg-muted-foreground" : allOk ? "bg-success" : "bg-warning")} />
          </span>
          <div className="min-w-0 flex-1">
            <div className={cn("font-bold leading-7", allOk ? "text-success-strong" : loading ? "text-foreground" : "text-warning-strong")}>
              {loading ? "در حال بررسی وضعیت فروشگاه…" : allOk ? "وضعیت کلی فروشگاه: فعال و کاملاً پایدار" : "وضعیت کلی فروشگاه: نیازمند بررسی"}
            </div>
            <div className="mt-0.5 text-xs leading-6 text-muted-foreground">
              {loading ? "لطفاً چند لحظه صبر کنید" : allOk ? "تمامی بخش‌های فروشگاه بدون خطا در حال فعالیت هستند" : "برخی بخش‌های فروشگاه پاسخ نمی‌دهند؛ چند دقیقه بعد دوباره بررسی کنید"}
            </div>
          </div>
        </div>
      </div>

      {/* Three status cards */}
      <div className="mt-3 grid gap-2.5 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
        {checks.map((c) => (
          <div key={c.title} className="flex items-center gap-3 rounded-xl border bg-card p-3">
            <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", loading ? "bg-muted text-muted-foreground" : c.ok ? "bg-success-soft text-success-strong" : "bg-warning-soft text-warning-strong")}>
              <c.icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 text-right">
              <div className="text-xs font-semibold leading-5 text-muted-foreground">{c.title}</div>
              <div className={cn("text-sm font-bold", loading ? "text-muted-foreground" : c.ok ? "text-success-strong" : "text-warning-strong")}>
                {loading ? "…" : c.ok ? c.good : c.bad}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* SEO tools */}
      <div className="mt-5 space-y-2.5">
        <h3 className="text-sm font-bold">ابزارهای سئو و موتورهای جستجو</h3>
        {seoTools.map((f) => (
          <div key={f.path} className="rounded-xl border bg-card p-3.5">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <f.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1 text-right">
                <div className="text-sm font-bold">{f.title}</div>
                <p className="mt-0.5 text-xs leading-6 text-muted-foreground">{f.subtitle}</p>
              </div>
            </div>
            <Button size="sm" variant="outline" className="mt-3 h-10 w-full rounded-xl" onClick={() => setPreview({ title: f.title, path: f.path, note: f.subtitle })}>
              {f.button}
            </Button>
          </div>
        ))}
      </div>

      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{preview?.title}</DialogTitle>
            <DialogDescription>{preview?.note}</DialogDescription>
          </DialogHeader>
          <pre dir="ltr" className="max-h-[60vh] overflow-auto rounded-xl bg-navy p-4 text-left font-mono text-xs leading-6 text-navy-foreground">
            {doc.isPending ? "در حال بارگذاری…" : doc.data?.text || "این فایل خالی است."}
          </pre>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
