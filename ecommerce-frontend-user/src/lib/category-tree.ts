/** Category helpers. The API may return `parent` as an id or as a populated { _id, title, slug } object. */
export type Cat = { _id: string; title: string; slug: string; parent?: string | null; order: number; image?: string; description?: string; [k: string]: any };

export const parentIdOf = (parent: unknown): string | null =>
  !parent ? null : typeof parent === "object" ? ((parent as { _id?: string })._id ?? null) : String(parent);

/** Flat category list with `parent` always normalised to an id (or null for root categories). */
export const normalizeCats = (list: any[]): Cat[] => list.map((c) => ({ ...c, parent: parentIdOf(c.parent), order: c.order ?? 0 }));

export const byOrder = (a: Cat, b: Cat) => a.order - b.order;

export const childrenOf = (cats: Cat[], id: string | null | undefined): Cat[] =>
  id ? cats.filter((c) => c.parent === id).sort(byOrder) : [];

/** Chain from the root down to `cat` (inclusive). Guards against cycles. */
export const pathTo = (cats: Cat[], cat: { _id: string } | null | undefined): Cat[] => {
  const out: Cat[] = [];
  const seen = new Set<string>();
  let cur = cat ? cats.find((c) => c._id === cat._id) : undefined;
  while (cur && !seen.has(cur._id)) {
    seen.add(cur._id);
    out.unshift(cur);
    cur = cur.parent ? cats.find((c) => c._id === cur!.parent) : undefined;
  }
  return out;
};
