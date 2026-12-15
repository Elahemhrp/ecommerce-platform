import { createFileRoute, Link } from "@tanstack/react-router";
import { organizationLd, seoHead, titles, websiteLd } from "@/lib/seo";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { toast } from "sonner";
import hero from "@/assets/hero.jpg";
import { Button } from "@/components/ui/button";
import { Skel } from "@/components/shop/bits";
import { Catalog } from "@/components/shop/Catalog";
import { ProductCard, ViewSwitch, listCls, type Product } from "@/components/shop/ProductCard";
import { api } from "@/lib/api";
import { toastErr, useAuth } from "@/lib/hooks";
import { useUI } from "@/lib/ui-store";

export const Route = createFileRoute("/")({
  head: () => seoHead({
    title: titles.home,
    description: "پیشنهادات هوشمند، محبوب‌ترین محصولات و دسته‌بندی‌های کالای دیجیتال در زرین‌شاپ؛ موبایل، لپ‌تاپ و لوازم جانبی اصل با ارسال سریع.",
    path: "/",
    jsonLd: [organizationLd(), websiteLd()],
  }),
  component: Home,
});

function Section({ title, sub, action, children }: { title: string; sub?: string | undefined; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mx-auto mt-14 max-w-7xl px-4">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-2xl font-black">{title}</h2>{sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}

const Row = ({ children }: { children: React.ReactNode }) => {
  const view = useUI((s) => s.view);
  return <div className={listCls(view, "md:grid-cols-3 lg:grid-cols-5")}>{children}</div>;
};
const Loading = () => <Row>{Array.from({ length: 5 }).map((_, i) => <Skel key={i} className="aspect-[3/4]" />)}</Row>;

function Recommendations() {
  const { user } = useAuth();
  const view = useUI((s) => s.view);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["recs", user?._id], enabled: !!user, queryFn: () => api<Product[]>("GET", "/api/recommendations/my-recommendations") });
  if (!user) return null;
  const cold = q.data?.meta?.["isColdStart"];
  const refresh = async () => {
    try { const r = await api("POST", "/api/recommendations/refresh"); toast.success(r.message || "بروزرسانی شد"); qc.invalidateQueries({ queryKey: ["recs"] }); }
    catch (e) { toastErr(e); }
  };
  return (
    <Section
      title={cold === false ? "پیشنهادات هوشمند اختصاصی شما" : "پرفروش‌ترین محصولات (پیشنهاد اولیه)"}
      sub={q.data?.message}
      action={<div className="flex items-center gap-2"><Button variant="outline" size="sm" onClick={refresh}><RefreshCw /> بروزرسانی پیشنهادات</Button><ViewSwitch /></div>}
    >
      {q.isLoading ? <Loading /> : <Row>{q.data?.data?.map((p) => <ProductCard key={p._id} p={p} layout={view} />)}</Row>}
    </Section>
  );
}

function Home() {
  const view = useUI((s) => s.view);
  const roots = useQuery({ queryKey: ["roots"], queryFn: async () => (await api<any[]>("GET", "/api/categories", { query: { parent: "root" } })).data ?? [] });
  const top = useQuery({ queryKey: ["top"], queryFn: async () => (await api<{ productId: string; score: number; interactionCount: number; details: Product }[]>("GET", "/api/interactions/top-products", { query: { limit: 10 } })).data ?? [] });

  return (
    <div>
      <section className="mx-auto max-w-7xl px-4 pt-6">
        <div className="hero-surface relative overflow-hidden rounded-3xl">
          <img src={hero} alt="محصولات دیجیتال لوکس" width={1600} height={912} decoding="async" fetchPriority="high" className="absolute inset-0 size-full object-cover opacity-60" />
          <div className="relative max-w-xl px-6 py-16 sm:px-12 sm:py-24">
            <span className="inline-flex items-center gap-1 rounded-full bg-gold/20 px-3 py-1 text-xs text-gold-soft"><Sparkles className="size-3" /> کالکشن جدید ۱۴۰۵</span>
            <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">تجربه‌ای <span className="text-gold-gradient">طلایی</span> از خرید دیجیتال</h1>
            <p className="mt-4 opacity-80">اصالت کالا، ارسال سریع و پیشنهادهای هوشمند متناسب با سلیقه شما.</p>
            <div className="mt-8 flex gap-3">
              <Button asChild variant="gold" size="lg"><Link to="/products">شروع خرید</Link></Button>
            </div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs sm:text-sm">
          {[[Truck, "ارسال سریع به سراسر کشور"], [ShieldCheck, "ضمانت اصالت کالا"], [Sparkles, "پیشنهاد هوشمند"]].map(([I, t]: any) => (
            <div key={t} className="flex flex-col items-center gap-2 rounded-2xl border bg-card p-4 sm:flex-row sm:justify-center"><I className="size-5 text-gold" />{t}</div>
          ))}
        </div>
      </section>

      <Section title="دسته‌بندی‌ها">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {roots.isLoading ? Array.from({ length: 4 }).map((_, i) => <Skel key={i} className="h-40" />) : roots.data?.map((c) => (
            <Link key={c._id} to="/category/$slug" params={{ slug: c.slug }} className="group relative h-40 overflow-hidden rounded-2xl">
              <img src={c.image} alt={c.title} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover transition group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-navy/90 to-transparent" />
              <span className="absolute bottom-3 start-4 text-lg font-bold text-navy-foreground">{c.title}</span>
            </Link>
          ))}
        </div>
      </Section>

      <Recommendations />

      <Section title="محبوب‌ترین محصولات" sub="بر اساس امتیاز تعامل کاربران" action={<ViewSwitch />}>
        {top.isLoading ? <Loading /> : <Row>{top.data?.map((t) => <ProductCard key={t.productId} p={t.details} layout={view} badge={{ score: t.score, count: t.interactionCount }} />)}</Row>}
      </Section>

      <Section title="فروشگاه" sub="همه کالاها با فیلتر، مرتب‌سازی و دو حالت نمایش" action={<Button asChild variant="outline" size="sm"><Link to="/products">مشاهده همه</Link></Button>}>
        <Catalog init={{}} limit={8} />
      </Section>
    </div>
  );
}
