import { createFileRoute } from "@tanstack/react-router";
import { collectionLd, seoHead, titles } from "@/lib/seo";
import { publicGet } from "@/lib/ssr-fetch";
import { Catalog } from "@/components/shop/Catalog";

type S = { search?: string | undefined; sort?: string | undefined; inStock?: string | undefined };

export const Route = createFileRoute("/products")({
  validateSearch: (s: any): S => ({
    search: typeof s.search === "string" ? s.search : undefined,
    sort: typeof s.sort === "string" ? s.sort : undefined,
    inStock: s.inStock ? String(s.inStock) : undefined,
  }),
  // First page of the catalog goes into the server HTML as an ItemList (the grid itself loads on the client).
  loader: async () => ({ items: ((await publicGet<any[]>("/api/products?limit=24&page=1")).data ?? []) as { title: string; slug: string; images?: string[] }[] }),
  head: ({ match, loaderData }) => {
    const description = "فهرست کامل محصولات دیجیتال زرین‌شاپ با فیلتر قیمت، موجودی و مشخصات فنی.";
    const searching = Boolean(match.search?.search);
    return seoHead({
      title: titles.page("همه محصولات"),
      description,
      path: "/products",
      // Internal search result pages are thin, endless variations: keep them out of the index but let links be followed.
      ...(searching ? { robots: "noindex, follow" } : {}),
      jsonLd: searching ? [] : [collectionLd({ name: "همه محصولات", description, path: "/products", items: (loaderData?.items ?? []).map((i) => ({ name: i.title, path: `/product/${i.slug}`, image: i.images?.[0] })) })],
    });
  },
  component: Products,
});

function Products() {
  const s = Route.useSearch();
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:py-0">
      <Catalog
        key={s.search + (s.sort ?? "") + (s.inStock ?? "")}
        init={s}
        panes
        top={<h1 className="mb-6 text-2xl font-black">{s.search ? `نتایج جستجو برای «${s.search}»` : "همه محصولات"}</h1>}
      />
    </div>
  );
}
