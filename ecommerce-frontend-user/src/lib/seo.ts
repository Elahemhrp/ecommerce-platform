/**
 * Technical SEO helpers shared by every route.
 *
 * - `seoHead()` builds the object a route returns from `head()` (SSR-friendly static tags).
 * - `<SEOHead />` (components/shop/SEOHead.tsx) applies the same data on the client for pages whose
 *   title / image / structured data depend on fetched data (product, category).
 */
export const SITE_NAME = "زرین‌شاپ";
export const SITE_TAGLINE = "خرید آنلاین کالای دیجیتال با ضمانت اصالت";
export const SITE_URL: string =
  ((import.meta.env["VITE_SITE_URL"] as string | undefined) ?? "https://zarinshop.ir").replace(/\/+$/, "");

/** Public business facts. They must match what the contact / terms pages show. Override with VITE_* env vars. */
const env = (k: string) => (import.meta.env[k] as string | undefined) || undefined;
export const SITE_CONTACT = {
  email: env("VITE_CONTACT_EMAIL") ?? "support@zarinshop.ir",
  phone: env("VITE_CONTACT_PHONE") ?? "+982191000000",
  city: env("VITE_CONTACT_CITY") ?? "تهران",
  street: env("VITE_CONTACT_STREET") ?? "خیابان ولیعصر",
  /** Comma separated profile URLs (Instagram, Telegram, Aparat, ...). Helps search and AI engines tie the brand to one entity. */
  sameAs: (env("VITE_SOCIAL_URLS") ?? "").split(",").map((x) => x.trim()).filter(Boolean),
};

export type JsonLd = Record<string, unknown>;

/** JSON-LD text that is safe inside <script>: "<" is escaped so a title like </script> cannot break out. */
export const ldText = (ld: JsonLd) => JSON.stringify(ld).replace(/</g, "\\u003c");

export type SeoInput = {
  title: string;
  description: string;
  /** Canonical path without query string, e.g. "/product/iphone-15". Defaults to "/". */
  path?: string | undefined;
  image?: string | undefined;
  type?: "website" | "product" | undefined;
  /** Private / transactional pages: noindex, nofollow. Everything else: index, follow. */
  noindex?: boolean | undefined;
  /** Exact robots value, e.g. "noindex, follow" (search result pages). Wins over `noindex`. */
  robots?: string | undefined;
  jsonLd?: JsonLd[] | undefined;
};

/** Percent-encodes each path segment once (Persian slugs become valid URLs; already-encoded input is not double-encoded). */
const encodeSegments = (path: string) =>
  path.split("/").map((seg) => { try { return encodeURIComponent(decodeURIComponent(seg)); } catch { return encodeURIComponent(seg); } }).join("/");

export const absUrl = (path = "/") => {
  if (/^https?:\/\//i.test(path)) return path;
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${encodeSegments(p)}`;
};

/** Always strips query string + hash so filter / sort params never create duplicate URLs. */
export const canonicalPath = (path = "/") => (path.split(/[?#]/)[0] || "/").replace(/(.)\/+$/, "$1");

export const ROBOTS_PUBLIC = "index, follow";
export const ROBOTS_PRIVATE = "noindex, nofollow";

export type MetaTag = { name?: string; property?: string; content: string };

/** Flat list of meta tags (also consumed by <SEOHead /> on the client). */
export function seoMeta(i: SeoInput): MetaTag[] {
  const url = absUrl(canonicalPath(i.path));
  const tags: MetaTag[] = [
    { name: "description", content: i.description },
    { name: "robots", content: i.robots ?? (i.noindex ? ROBOTS_PRIVATE : ROBOTS_PUBLIC) },
    { property: "og:locale", content: "fa_IR" },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:title", content: i.title },
    { property: "og:description", content: i.description },
    { property: "og:url", content: url },
    { property: "og:type", content: i.type ?? "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: i.title },
    { name: "twitter:description", content: i.description },
  ];
  if (i.image) {
    const img = absUrl(i.image);
    tags.push({ property: "og:image", content: img }, { name: "twitter:image", content: img });
  }
  return tags;
}

/** Return value for a TanStack route's `head()` (loosely typed: the router's tag types are broader than we need). */
export function seoHead(i: SeoInput): { meta: any[]; links: any[]; scripts: any[] } {
  return {
    meta: [{ title: i.title }, ...seoMeta(i)],
    links: i.noindex ? [] : [{ rel: "canonical", href: absUrl(canonicalPath(i.path)) }],
    scripts: (i.jsonLd ?? []).map((ld) => ({ type: "application/ld+json", children: ldText(ld) })),
  };
}

/* ---------------- title / description templates (fluent Persian) ---------------- */
export const titles = {
  home: `${SITE_NAME} | ${SITE_TAGLINE}`,
  category: (name: string) => `خرید ${name} با بهترین قیمت | ${SITE_NAME}`,
  product: (name: string) => `خرید و قیمت ${name} | ${SITE_NAME}`,
  page: (name: string) => `${name} | ${SITE_NAME}`,
};

/* ---------------- JSON-LD factories ---------------- */
const ctx = "https://schema.org";

export const organizationLd = (): JsonLd => ({
  "@context": ctx,
  "@type": "OnlineStore",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  description: SITE_TAGLINE,
  url: SITE_URL,
  logo: absUrl("/favicon.svg"),
  email: SITE_CONTACT.email,
  telephone: SITE_CONTACT.phone,
  address: { "@type": "PostalAddress", addressLocality: SITE_CONTACT.city, streetAddress: SITE_CONTACT.street, addressCountry: "IR" },
  areaServed: { "@type": "Country", name: "ایران" },
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", telephone: SITE_CONTACT.phone, email: SITE_CONTACT.email, availableLanguage: "fa", areaServed: "IR" },
  knowsAbout: ["موبایل", "لپ‌تاپ", "لوازم صوتی", "ساعت هوشمند"],
  ...(SITE_CONTACT.sameAs.length ? { sameAs: SITE_CONTACT.sameAs } : {}),
});

export const websiteLd = (): JsonLd => ({
  "@context": ctx,
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  "@id": `${SITE_URL}/#website`,
  publisher: { "@id": `${SITE_URL}/#organization` },
  inLanguage: "fa-IR",
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/products?search={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
});

export const breadcrumbLd = (items: { name: string; path: string }[]): JsonLd => ({
  "@context": ctx,
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, k) => ({ "@type": "ListItem", position: k + 1, name: it.name, item: absUrl(canonicalPath(it.path)) })),
});

export type ProductLdInput = {
  id: string; name: string; description?: string | undefined; images?: string[] | undefined; price: number; inStock: boolean; path: string;
  brand?: string | undefined; ratingValue?: number | undefined; reviewCount?: number | undefined;
  /** Visible spec rows (name + value) so search and AI engines can answer "what is the RAM of ...". */
  specs?: { name: string; value: string }[] | undefined;
  category?: string | undefined;
};

/** Site prices are in toman; schema.org / Google only know ISO 4217, where Iran's currency is IRR (1 toman = 10 rial). */
export const tomanToRial = (toman: number) => Math.round(toman) * 10;

// Shipping and returns mirror the public terms page (/terms): 35,000 / 75,000 toman, 3-5 / 1-2 working days, 7-day returns.
const shippingDetails = (rate: number, minDays: number, maxDays: number): JsonLd => ({
  "@type": "OfferShippingDetails",
  shippingRate: { "@type": "MonetaryAmount", value: tomanToRial(rate), currency: "IRR" },
  shippingDestination: { "@type": "DefinedRegion", addressCountry: "IR" },
  deliveryTime: {
    "@type": "ShippingDeliveryTime",
    handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
    transitTime: { "@type": "QuantitativeValue", minValue: minDays, maxValue: maxDays, unitCode: "DAY" },
  },
});

export const productLd = (p: ProductLdInput): JsonLd => ({
  "@context": ctx,
  "@type": "Product",
  "@id": absUrl(canonicalPath(p.path)) + "#product",
  name: p.name,
  image: (p.images ?? []).map((x) => absUrl(x)),
  description: p.description || p.name,
  sku: p.id,
  ...(p.category ? { category: p.category } : {}),
  brand: { "@type": "Brand", name: p.brand || SITE_NAME },
  ...(p.specs?.length ? { additionalProperty: p.specs.slice(0, 30).map((x) => ({ "@type": "PropertyValue", name: x.name, value: x.value })) } : {}),
  offers: {
    "@type": "Offer",
    url: absUrl(canonicalPath(p.path)),
    price: tomanToRial(p.price),
    priceCurrency: "IRR",
    itemCondition: "https://schema.org/NewCondition",
    availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    seller: { "@id": `${SITE_URL}/#organization` },
    shippingDetails: [shippingDetails(35000, 3, 5), shippingDetails(75000, 1, 2)],
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "IR",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 7,
      returnMethod: "https://schema.org/ReturnByMail",
    },
  },
  // Google rejects aggregateRating with zero reviews, so it is only emitted once there is at least one.
  ...(p.ratingValue && p.reviewCount && p.reviewCount > 0
    ? { aggregateRating: { "@type": "AggregateRating", ratingValue: Number(p.ratingValue.toFixed(1)), reviewCount: p.reviewCount, bestRating: 5, worstRating: 1 } }
    : {}),
});

export const faqLd = (items: { q: string; a: string }[]): JsonLd => ({
  "@context": ctx,
  "@type": "FAQPage",
  mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
});

/** Listing page (category / all products): a CollectionPage whose ItemList is in the server HTML even though the grid itself loads on the client. */
export const collectionLd = (i: { name: string; description: string; path: string; items: { name: string; path: string; image?: string | undefined }[] }): JsonLd => ({
  "@context": ctx,
  "@type": "CollectionPage",
  name: i.name,
  description: i.description,
  url: absUrl(canonicalPath(i.path)),
  inLanguage: "fa-IR",
  isPartOf: { "@id": `${SITE_URL}/#website` },
  mainEntity: {
    "@type": "ItemList",
    numberOfItems: i.items.length,
    itemListElement: i.items.map((it, k) => ({ "@type": "ListItem", position: k + 1, url: absUrl(canonicalPath(it.path)), name: it.name, ...(it.image ? { image: absUrl(it.image) } : {}) })),
  },
});
