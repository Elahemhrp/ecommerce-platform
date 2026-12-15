import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { Catalog } from "@/components/shop/Catalog";
import { Empty, Skel } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { childrenOf, pathTo } from "@/lib/category-tree";
import { useCategories } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Breadcrumbs } from "@/components/shop/Breadcrumbs";
import { seoHead, titles } from "@/lib/seo";
import { categorySeo } from "@/lib/seo-data";
import { publicGet } from "@/lib/ssr-fetch";

export const Route = createFileRoute("/category/$slug")({
  // Server-side: real category title / description in the HTML, a real 404 for unknown slugs, and the first
  // products as an ItemList in JSON-LD (the product grid itself loads on the client).
  loader: async ({ params }) => {
    const cat = await publicGet<any>(`/api/categories/slug/${encodeURIComponent(params.slug)}`);
    // Deleted (or deactivated) category: send visitors to the full catalog instead of showing a dead 404 page.
    if (cat.status === 404) throw redirect({ to: "/products", search: {} });
    const c = cat.data;
    if (!c) return { category: null, parent: null, items: [] as any[] };
    // Category was renamed: the API still resolves the old slug, so send visitors (and search engines) to the new address.
    if (c.slug && c.slug !== params.slug) throw redirect({ to: "/category/$slug", params: { slug: c.slug }, statusCode: 301 });
    const [list, parent] = await Promise.all([
      publicGet<any[]>(`/api/products?category=${c._id}&limit=24&page=1`),
      c.parent ? publicGet<any>(`/api/categories/${c.parent}`) : Promise.resolve({ status: 0, data: null }),
    ]);
    return { category: c, parent: parent.data ? { title: parent.data.title as string, slug: parent.data.slug as string } : null, items: Array.isArray(list.data) ? list.data : [] };
  },
  head: ({ params, loaderData }) =>
    seoHead(
      loaderData?.category
        ? categorySeo(loaderData.category, loaderData.parent, loaderData.items)
        : { title: titles.category("کالای دیجیتال"), description: "محصولات این دسته‌بندی با فیلتر اختصاصی مشخصات فنی، قیمت شفاف و ارسال سریع از زرین‌شاپ.", path: `/category/${params.slug}` },
    ),
  component: CategoryPage,
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const seed = Route.useLoaderData();
  const nav = useNavigate();
  const cat = useQuery({
    queryKey: ["cat", slug], queryFn: async () => (await api<any>("GET", `/api/categories/slug/${slug}`)).data, retry: false,
    // Re-check now and then (and on tab focus) so a category deleted while it is open is noticed.
    refetchInterval: 60_000, ...(seed.category ? { initialData: seed.category } : {}),
  });
  const { data: cats = [] } = useCategories();
  const c = cat.data;
  // The category was deleted or deactivated while the visitor was on it (or the link is stale): go to its parent
  // if that still exists, otherwise to all products, with a short notice instead of an error page.
  const lastSeen = useRef<any>(seed.category);
  useEffect(() => { if (c) lastSeen.current = c; }, [c]);
  const gone = cat.isError && (cat.error as { status?: number } | null)?.status === 404;
  useEffect(() => {
    if (!gone) return;
    const parent = cats.find((x) => x._id === lastSeen.current?.parent);
    toast.info("این دسته‌بندی دیگر وجود ندارد");
    if (parent) nav({ to: "/category/$slug", params: { slug: parent.slug }, replace: true });
    else nav({ to: "/products", search: {}, replace: true });
  }, [gone, cats, nav]);
  // Opened through an old slug (client-side navigation or stale cache): replace it with the current one.
  useEffect(() => { if (c?.slug && c.slug !== slug) nav({ to: "/category/$slug", params: { slug: c.slug }, replace: true }); }, [c?.slug, slug, nav]);

  const chain = pathTo(cats, c);
  const ancestors = chain.length ? chain.slice(0, -1) : seed.parent ? [seed.parent as { title: string; slug: string }] : [];
  const children = c ? childrenOf(cats, c._id) : [];
  // Inside a leaf category show its siblings, so visitors can hop between related sub-categories.
  const parentId = chain.length > 1 ? chain[chain.length - 2]?._id ?? null : null;
  const chips = children.length ? children : childrenOf(cats, parentId);

  if (cat.isLoading) return <div className="mx-auto max-w-7xl px-4 py-8"><Skel className="h-40" /></div>;
  if (gone) return <div className="mx-auto max-w-7xl px-4 py-16"><Empty title="این دسته‌بندی دیگر وجود ندارد؛ در حال انتقال…" /></div>;
  if (!c) return <div className="mx-auto max-w-7xl px-4 py-16"><Empty title="دسته‌بندی یافت نشد" /></div>;
  const crumbs = [
    { label: "خانه", to: "/" },
    ...ancestors.map((a) => ({ label: a.title as string, to: "/category/$slug", params: { slug: a.slug as string } })),
    { label: c.title as string },
  ];
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 text-right lg:py-0" dir="rtl">
      <Catalog
        key={c._id}
        categoryId={c._id}
        init={{}}
        panes
        top={(
        <header className="hero-surface relative mb-6 overflow-hidden rounded-3xl p-8">
          {c.image && <img src={c.image} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.display = "none"; }} className="absolute inset-0 size-full object-cover opacity-25" />}
          <div className="relative">
            <Breadcrumbs items={crumbs} className="opacity-80" />
            <h1 className="mt-2 text-3xl font-black">{c.title}</h1>
            <p className="mt-2 max-w-xl text-sm opacity-80">{c.description}</p>
            {chips.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2" aria-label={children.length ? "زیردسته‌ها" : "دسته‌های هم‌سطح"}>
                {chips.map((ch) => (
                  <Link key={ch._id} to="/category/$slug" params={{ slug: ch.slug }} aria-current={ch._id === c._id ? "page" : undefined}
                    className={cn("rounded-full px-3 py-1 text-sm backdrop-blur hover:bg-gold hover:text-gold-foreground", ch._id === c._id ? "bg-gold text-gold-foreground" : "bg-card/15")}>{ch.title}</Link>
                ))}
              </div>
            )}
          </div>
        </header>
        )}
      />
    </div>
  );
}
