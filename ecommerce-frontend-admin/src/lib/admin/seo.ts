// SEO helpers: the admin is not expected to know SEO, so meta title / description are generated
// automatically from the title and description unless the admin explicitly types something else.

export const SITE_NAME = "زرین‌شاپ";
export const META_TITLE_MAX = 60;
export const META_DESCRIPTION_MAX = 160;

const collapse = (s: string) => s.replace(/\s+/g, " ").trim();

/** Shorten at a word boundary and add "…" (the result never exceeds `max` characters). */
export function clip(text: string, max: number): string {
  const s = collapse(text);
  if (s.length <= max) return s;
  let cut = s.slice(0, max - 1);
  const i = cut.lastIndexOf(" ");
  if (i > (max - 1) * 0.6) cut = cut.slice(0, i);
  return `${cut.replace(/[\s،,.\-–:؛]+$/, "")}…`;
}

export function autoMetaTitle(title: string): string {
  const t = collapse(title);
  if (!t) return "";
  const withSite = `${t} | ${SITE_NAME}`;
  return withSite.length <= META_TITLE_MAX ? withSite : clip(t, META_TITLE_MAX);
}

export function autoMetaDescription(title: string, description: string): string {
  const t = collapse(title);
  const d = collapse(description);
  if (d.length >= 10) return clip(d, META_DESCRIPTION_MAX);
  if (!t) return "";
  return clip(`خرید آنلاین ${t} با بهترین قیمت و ارسال سریع از ${SITE_NAME}${d ? ` — ${d}` : ""}`, META_DESCRIPTION_MAX);
}

/** What will actually be saved: the admin's own text if they typed one, otherwise the auto-generated one. */
export function resolveSeo(v: { title: string; description: string; metaTitle: string; metaDescription: string }) {
  return {
    metaTitle: v.metaTitle.trim() || autoMetaTitle(v.title),
    metaDescription: v.metaDescription.trim() || autoMetaDescription(v.title, v.description),
  };
}
