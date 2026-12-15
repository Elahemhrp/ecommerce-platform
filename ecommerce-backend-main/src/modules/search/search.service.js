const meili = require("./meili.client");
const env = require("../../config/env");
const ProductModel = require("../product/product.model");
const CategoryModel = require("../category/category.model");
const { normalizeFa } = require("./search.normalize");
const { buildSettings } = require("./search.config");

const INDEX = env.MEILI_INDEX;
const MAX_HITS = 1000;
const BATCH = 500;

const stripHtml = (s) => String(s ?? "").replace(/<[^>]*>/g, " ");
const flattenOptions = (options) =>
  Object.values(options || {})
    .flatMap((v) => (Array.isArray(v) ? v : [v]))
    .filter((v) => v !== null && v !== undefined && typeof v !== "object")
    .map((v) => (v === true ? "" : v === false ? "" : String(v)))
    .join(" ");

class SearchService {
  constructor() {
    this.ready = false;
    this.lastError = null;
    this._reindexing = null;
  }

  isEnabled() {
    return meili.enabled();
  }

  /** وضعیت موتور؛ در لاگ راه‌اندازی و endpoint سلامت استفاده می‌شود. */
  status() {
    return { engine: this.isEnabled() ? "meilisearch" : "mongodb", ready: this.ready, lastError: this.lastError };
  }

  async init() {
    if (!this.isEnabled()) {
      console.log("🔎 Search: Meilisearch is not configured; searching with MongoDB.");
      return false;
    }
    try {
      await meili.request("GET", "/health");
      const task = await meili.request("PATCH", `/indexes/${INDEX}/settings`, buildSettings());
      await meili.waitForTask(task.taskUid);
      this.ready = true;
      this.lastError = null;
      console.log(`🔎 Search: Meilisearch is ready (index: ${INDEX}).`);
    } catch (err) {
      this.ready = false;
      this.lastError = err.message;
      console.warn(`⚠️ Search: Could not connect to Meilisearch (${err.message}). Falling back to MongoDB search for now.`);
    }
    return this.ready;
  }

  async _categoryMap() {
    const cats = await CategoryModel.find().select("title slug parent").lean();
    const byId = new Map(cats.map((c) => [String(c._id), c]));
    const info = (id) => {
      const ids = [];
      const titles = [];
      let cur = byId.get(String(id));
      let guard = 0;
      while (cur && guard++ < 10) {
        ids.push(String(cur._id));
        titles.unshift(cur.title);
        cur = cur.parent ? byId.get(String(cur.parent)) : null;
      }
      return { ids, titles, leaf: byId.get(String(id)) };
    };
    return { info };
  }

  buildDocument(p, catInfo) {
    const { ids, titles, leaf } = catInfo(p.categoryId);
    const tags = Array.isArray(p.tags) ? p.tags.join(" ") : "";
    const options = flattenOptions(p.options);
    return {
      id: String(p._id),
      // فیلدهای نرمال‌شده برای جستجو
      searchTitle: normalizeFa(p.title),
      searchTags: normalizeFa(tags),
      searchCategory: normalizeFa(titles.join(" ")),
      searchOptions: normalizeFa(options),
      searchDescription: normalizeFa(stripHtml(p.description)).slice(0, 600),
      // فیلدهای نمایشی/فیلتر
      title: p.title,
      slug: p.slug,
      price: p.price,
      inStock: (p.stock ?? 0) > 0,
      image: p.images?.[0] ?? null,
      categoryIds: ids,
      categoryTitle: leaf?.title ?? null,
      categorySlug: leaf?.slug ?? null,
      createdAt: p.createdAt ? new Date(p.createdAt).getTime() : 0,
      popularity: (p.purchaseCount ?? 0) * 5 + (p.viewCount ?? 0) * 0.05,
    };
  }

  /** بازسازی کامل ایندکس از MongoDB (همزمانی ندارد: اگر در حال اجراست همان را برمی‌گرداند). */
  reindexAll() {
    if (!this.isEnabled()) return Promise.resolve({ skipped: true });
    if (this._reindexing) return this._reindexing;
    this._reindexing = this._doReindex().finally(() => {
      this._reindexing = null;
    });
    return this._reindexing;
  }

  async _doReindex() {
    if (!this.ready) await this.init();
    if (!this.ready) return { skipped: true, reason: this.lastError };

    const { info } = await this._categoryMap();
    const products = await ProductModel.find().select("title slug description price stock categoryId images options tags viewCount purchaseCount createdAt").lean();
    const docs = products.map((p) => this.buildDocument(p, info));

    for (let i = 0; i < docs.length; i += BATCH) {
      const task = await meili.request("POST", `/indexes/${INDEX}/documents?primaryKey=id`, docs.slice(i, i + BATCH), { timeout: 30000 });
      await meili.waitForTask(task.taskUid);
    }

    // محصولاتی که دیگر در MongoDB نیستند از ایندکس حذف شوند
    let removed = 0;
    try {
      const existing = await meili.request("GET", `/indexes/${INDEX}/documents?fields=id&limit=100000`);
      const keep = new Set(docs.map((d) => d.id));
      const stale = (existing?.results ?? []).map((d) => d.id).filter((id) => !keep.has(id));
      if (stale.length) {
        const task = await meili.request("POST", `/indexes/${INDEX}/documents/delete-batch`, stale);
        await meili.waitForTask(task.taskUid);
        removed = stale.length;
      }
    } catch (err) {
      console.warn(`⚠️ Search: پاک‌سازی ایندکس انجام نشد (${err.message})`);
    }
    return { indexed: docs.length, removed };
  }

  /** افزودن/به‌روزرسانی یک محصول؛ هرگز خطا پرت نمی‌کند (فقط لاگ). */
  async syncProduct(id) {
    if (!this.isEnabled() || !this.ready) return;
    try {
      const product = await ProductModel.findById(id).lean();
      if (!product) return this.removeProduct(id);
      const { info } = await this._categoryMap();
      await meili.request("POST", `/indexes/${INDEX}/documents?primaryKey=id`, [this.buildDocument(product, info)]);
    } catch (err) {
      console.warn(`⚠️ Search sync: ${err.message}`);
    }
  }

  async removeProduct(id) {
    if (!this.isEnabled() || !this.ready) return;
    try {
      await meili.request("DELETE", `/indexes/${INDEX}/documents/${String(id)}`);
    } catch (err) {
      console.warn(`⚠️ Search remove: ${err.message}`);
    }
  }

  /**
   * شناسهٔ محصولاتی که با عبارت جستجو می‌خوانند، به ترتیب ارتباط.
   * اگر موتور در دسترس نباشد null برمی‌گردد (تا MongoDB جایگزین شود).
   */
  async searchIds(q) {
    if (!this.isEnabled() || !this.ready) return null;
    const query = normalizeFa(q);
    if (!query) return null;
    try {
      const res = await meili.request("POST", `/indexes/${INDEX}/search`, {
        q: query,
        limit: MAX_HITS,
        attributesToRetrieve: ["id"],
        matchingStrategy: "all",
      });
      return (res?.hits ?? []).map((h) => h.id);
    } catch (err) {
      this.lastError = err.message;
      console.warn(`⚠️ Search: ${err.message}`);
      return null;
    }
  }

  /** پیشنهاد هنگام تایپ: چند محصول + دسته‌بندی‌های مرتبط. */
  async suggest(q, { limit = 6 } = {}) {
    const query = normalizeFa(q);
    if (!query) return { query: "", products: [], categories: [] };

    if (this.isEnabled() && this.ready) {
      try {
        const res = await meili.request("POST", `/indexes/${INDEX}/search`, {
          q: query,
          limit,
          attributesToRetrieve: ["id", "title", "slug", "price", "image", "inStock", "categoryTitle", "categorySlug"],
          facets: ["categoryTitle"],
          matchingStrategy: "all",
        });
        const slugByTitle = new Map((res.hits ?? []).map((h) => [h.categoryTitle, h.categorySlug]));
        const dist = res.facetDistribution?.categoryTitle ?? {};
        const categories = await this._categoriesByTitles(Object.keys(dist), slugByTitle, dist);
        return { query, products: (res.hits ?? []).map(({ id, title, slug, price, image, inStock, categoryTitle }) => ({ id, title, slug, price, image, inStock, categoryTitle })), categories: categories.slice(0, 3) };
      } catch (err) {
        this.lastError = err.message;
        console.warn(`⚠️ Search suggest: ${err.message}`);
      }
    }
    return this._suggestFromMongo(query, limit);
  }

  async _categoriesByTitles(titles, slugByTitle, dist) {
    const missing = titles.filter((t) => !slugByTitle.get(t));
    let extra = new Map();
    if (missing.length) {
      const rows = await CategoryModel.find({ title: { $in: missing } }).select("title slug").lean();
      extra = new Map(rows.map((c) => [c.title, c.slug]));
    }
    return titles
      .map((t) => ({ title: t, slug: slugByTitle.get(t) || extra.get(t), count: dist[t] }))
      .filter((c) => c.slug)
      .sort((a, b) => b.count - a.count);
  }

  /** جایگزین بدون Meilisearch: هر کلمه باید در عنوان باشد (پیشوندی برای کلمهٔ آخر). */
  async _suggestFromMongo(query, limit) {
    const terms = query.split(" ").filter(Boolean).slice(0, 6);
    const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const filter = { $and: terms.map((t) => ({ title: { $regex: esc(t), $options: "i" } })) };
    const rows = await ProductModel.find(filter).sort({ purchaseCount: -1 }).limit(limit).select("title slug price images stock categoryId").populate("categoryId", "title slug").lean();
    const cats = new Map();
    for (const r of rows) {
      const c = r.categoryId;
      if (c) cats.set(c.slug, { title: c.title, slug: c.slug, count: (cats.get(c.slug)?.count ?? 0) + 1 });
    }
    return {
      query,
      products: rows.map((r) => ({ id: String(r._id), title: r.title, slug: r.slug, price: r.price, image: r.images?.[0] ?? null, inStock: (r.stock ?? 0) > 0, categoryTitle: r.categoryId?.title ?? null })),
      categories: [...cats.values()].sort((a, b) => b.count - a.count).slice(0, 3),
    };
  }
}

module.exports = new SearchService();
