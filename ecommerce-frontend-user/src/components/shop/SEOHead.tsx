import { useEffect } from "react";
import { absUrl, canonicalPath, ldText, seoMeta, type SeoInput } from "@/lib/seo";

/**
 * Applies title, description, Open Graph / Twitter tags, canonical URL, robots directive and
 * JSON-LD to <head> for pages whose values depend on fetched data (product, category).
 * Static pages use `seoHead()` from the route's `head()` instead; this component only upserts
 * on top of those tags and puts everything back on unmount, so navigating never leaks tags.
 */
export function SEOHead(props: SeoInput) {
  const key = JSON.stringify(props);
  useEffect(() => {
    const i = JSON.parse(key) as SeoInput;
    const undo: (() => void)[] = [];
    const prevTitle = document.title;
    document.title = i.title;
    undo.push(() => { document.title = prevTitle; });

    for (const m of seoMeta(i)) {
      const attr = m.name ? "name" : "property";
      const id = (m.name ?? m.property)!;
      const found = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${id}"]`);
      if (found) {
        const old = found.content;
        found.content = m.content;
        undo.push(() => { found.content = old; });
      } else {
        const el = document.createElement("meta");
        el.setAttribute(attr, id);
        el.content = m.content;
        el.dataset["seo"] = "1";
        document.head.appendChild(el);
        undo.push(() => el.remove());
      }
    }

    // Canonical: noindex pages get none; public pages always point at the query-free URL.
    if (!i.noindex) {
      const href = absUrl(canonicalPath(i.path));
      const found = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (found) {
        const old = found.href;
        found.href = href;
        undo.push(() => { found.href = old; });
      } else {
        const el = document.createElement("link");
        el.rel = "canonical";
        el.href = href;
        el.dataset["seo"] = "1";
        document.head.appendChild(el);
        undo.push(() => el.remove());
      }
    }

    for (const ld of i.jsonLd ?? []) {
      const el = document.createElement("script");
      el.type = "application/ld+json";
      el.dataset["seo"] = "1";
      el.text = ldText(ld);
      document.head.appendChild(el);
      undo.push(() => el.remove());
    }
    return () => undo.reverse().forEach((f) => f());
  }, [key]);
  return null;
}
