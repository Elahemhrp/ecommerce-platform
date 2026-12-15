import { describe, expect, it } from "vitest";
import { absUrl, collectionLd, faqLd, ldText, organizationLd, productLd, seoHead, tomanToRial } from "@/lib/seo";
import { categorySeo, productSeo } from "@/lib/seo-data";
import { FAQ } from "@/lib/faq-data";
import { robotsTxt } from "@/lib/robots";

const product: any = {
  _id: "p1", title: "گوشی سامسونگ A15", slug: "گوشی-سامسونگ-a15", price: 12_500_000, stock: 4,
  images: ["https://cdn.example.com/a.jpg"], description: "گوشی اقتصادی با باتری قوی",
  categoryId: { _id: "c1", title: "موبایل", slug: "mobile" }, options: { brand: "سامسونگ", ram: 8, colors: [] },
};

describe("technical SEO helpers", () => {
  it("converts toman to rial (ISO 4217 has IRR, not IRT)", () => {
    expect(tomanToRial(12_500_000)).toBe(125_000_000);
    const offer = (productLd({ id: "1", name: "x", price: 1000, inStock: true, path: "/product/x" }) as any).offers;
    expect(offer.priceCurrency).toBe("IRR");
    expect(offer.price).toBe(10_000);
    expect(offer.availability).toContain("InStock");
  });

  it("percent-encodes Persian slugs once", () => {
    const u = absUrl("/product/گوشی-a15");
    expect(u).toMatch(/^https?:\/\/[^/]+\/product\/%/);
    expect(absUrl(u.replace(/^https?:\/\/[^/]+/, ""))).toBe(u);
  });

  it("cannot be broken out of a <script> tag", () => {
    expect(ldText({ name: "</script><script>alert(1)</script>" })).not.toContain("<");
  });

  it("builds product meta + JSON-LD from loader data", () => {
    const seo = productSeo(product, { total: 3, average: "4.5" }, [{ key: "ram", title: "رم", unit: "GB" }]);
    expect(seo.path).toBe("/product/گوشی-سامسونگ-a15");
    expect(seo.image).toBe("https://cdn.example.com/a.jpg");
    const ld = seo.jsonLd as any[];
    expect(ld[0]["@type"]).toBe("Product");
    expect(ld[0].aggregateRating.reviewCount).toBe(3);
    expect(ld[0].additionalProperty.map((x: any) => x.name)).toContain("رم");
    expect(ld[0].brand.name).toBe("سامسونگ");
    expect(ld[1]["@type"]).toBe("BreadcrumbList");
    // empty option arrays (variant lists without values) are not emitted as specs
    expect(JSON.stringify(ld[0].additionalProperty)).not.toContain("colors");
  });

  it("marks sold-out products OutOfStock but keeps them indexable", () => {
    const seo = productSeo({ ...product, stock: 0 });
    expect((seo.jsonLd as any[])[0].offers.availability).toContain("OutOfStock");
    expect(seoHead(seo).meta.find((m: any) => m.name === "robots")?.content).toBe("index, follow");
  });

  it("does not emit aggregateRating without reviews", () => {
    expect(JSON.stringify(productSeo(product).jsonLd)).not.toContain("aggregateRating");
  });

  it("lets search result pages be noindex,follow", () => {
    const h = seoHead({ title: "t", description: "d", path: "/products", robots: "noindex, follow" });
    expect(h.meta.find((m: any) => m.name === "robots")?.content).toBe("noindex, follow");
  });

  it("builds category meta with an ItemList", () => {
    const seo = categorySeo({ title: "موبایل", slug: "mobile" }, null, [{ title: "A15", slug: "a15" }]);
    const col = (seo.jsonLd as any[]).find((x) => x["@type"] === "CollectionPage");
    expect(col.mainEntity.numberOfItems).toBe(1);
    expect(collectionLd({ name: "n", description: "d", path: "/p", items: [] })["mainEntity"]).toBeTruthy();
  });

  it("organization has no empty sameAs and is an OnlineStore", () => {
    const o = organizationLd() as any;
    expect(o["@type"]).toBe("OnlineStore");
    expect("sameAs" in o ? o.sameAs.length > 0 : true).toBe(true);
  });

  it("FAQ JSON-LD matches the visible questions", () => {
    const ld = faqLd(FAQ) as any;
    expect(ld.mainEntity).toHaveLength(FAQ.length);
    expect(ld.mainEntity[0].acceptedAnswer.text).toBe(FAQ[0]!.a);
  });

  it("robots.txt blocks private pages, allows the rest and points to the sitemap", () => {
    const t = robotsTxt();
    expect(t).toContain("User-agent: *\nAllow: /");
    for (const p of ["/api/", "/cart", "/checkout", "/dashboard"]) expect(t).toContain(`Disallow: ${p}`);
    expect(t).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
  });
});
