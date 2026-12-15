import type { Product } from "@/components/shop/ProductCard";
import { specValue } from "./format";
import { breadcrumbLd, collectionLd, productLd, SITE_NAME, titles, type SeoInput } from "./seo";

type OptionMeta = { key: string; title?: string; unit?: string | null };
type Summary = { total?: number; average?: number | string } | null | undefined;

/** Everything a product page needs in <head>, from data the route loader already fetched (so it is in the server HTML). */
export function productSeo(p: Product, summary?: Summary, options?: OptionMeta[] | null): SeoInput {
  const path = `/product/${p.slug}`;
  const meta = new Map((options ?? []).map((o) => [o.key, o]));
  const specs = Object.entries(p.options ?? {})
    .filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0))
    .map(([key, value]) => ({ name: meta.get(key)?.title ?? key, value: specValue(value, meta.get(key)?.unit) }));
  const brand = typeof p.options?.["brand"] === "string" ? (p.options["brand"] as string) : undefined;
  const ratingValue = summary?.total ? Number(summary.average) : (p.averageRating ?? p.rating);
  const reviewCount = summary?.total ?? p.reviewCount;
  const crumbs = [
    { name: "خانه", path: "/" },
    ...(p.categoryId ? [{ name: p.categoryId.title, path: `/category/${p.categoryId.slug}` }] : []),
    { name: p.title, path },
  ];
  return {
    title: titles.product(p.title),
    description: (p.description ? p.description.replace(/\s+/g, " ").slice(0, 150) : `خرید ${p.title} با ضمانت اصالت و ارسال سریع`) + ` | ${SITE_NAME}`,
    path,
    type: "product",
    image: p.images?.[0],
    jsonLd: [
      productLd({ id: p._id, name: p.title, description: p.description, images: p.images, price: p.price, inStock: p.stock > 0, path, brand, ratingValue, reviewCount, specs, category: p.categoryId?.title }),
      breadcrumbLd(crumbs),
    ],
  };
}

type Cat = { title: string; slug: string; description?: string; metaTitle?: string; metaDescription?: string; image?: string; parent?: string | null };
type ListItem = { title: string; slug: string; images?: string[] };

export function categorySeo(c: Cat, parent: { title: string; slug: string } | null, items: ListItem[]): SeoInput {
  const path = `/category/${c.slug}`;
  const description = c.metaDescription || c.description || `خرید ${c.title} با بهترین قیمت، گارانتی اصالت و ارسال سریع از ${SITE_NAME}.`;
  return {
    title: c.metaTitle ? `${c.metaTitle} | ${SITE_NAME}` : titles.category(c.title),
    description,
    path,
    image: c.image,
    jsonLd: [
      breadcrumbLd([{ name: "خانه", path: "/" }, ...(parent ? [{ name: parent.title, path: `/category/${parent.slug}` }] : []), { name: c.title, path }]),
      collectionLd({ name: c.title, description, path, items: items.map((i) => ({ name: i.title, path: `/product/${i.slug}`, image: i.images?.[0] })) }),
    ],
  };
}
