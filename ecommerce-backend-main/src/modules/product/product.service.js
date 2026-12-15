const productRepository = require("./product.repository");
const ProductModel = require("./product.model");
const optionService = require("../option/option.service");
const categoryService = require("../category/category.service");
const ReviewModel = require("../review/review.model");
const InteractionModel = require("../interaction/interaction.model");
const createError = require("http-errors");
const SlugUtil = require("../../shared/utils/slug.util");
const logger = require("../../shared/utils/logger");
const {
  isSet,
  mongoRange,
  mongoDateRange,
  resolveSort,
} = require("../../shared/utils/query.util");

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const OPTION_PARAM = /^options\[([a-z][a-z0-9_]*)\](?:\[(min|max)\])?$/;
const MAX_LIMIT = 100;
const SLUG_SUFFIX_TRIES = 30;
const MAX_FACET_OPTIONS = 30;
const MAX_FACET_VALUES = 50;
const DELETE_CHUNK = 500;

/** «لپ تاپ» → "لپ" "تاپ": هر عبارت داخل کوتیشن، یک شرط AND در جستجوی متنی Mongo است. */
const toAllTermsSearch = (text) =>
  String(text)
    .replace(/"/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^-+/, ""))
    .filter(Boolean)
    .slice(0, 8)
    .map((t) => `"${t}"`)
    .join(" ");

const searchService = require("../search/search.service");

const SORTS = {
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  popular: { viewCount: -1 },
  bestselling: { purchaseCount: -1 },
};

const isEmptyValue = (v) =>
  v === undefined ||
  v === null ||
  (typeof v === "string" && v.trim() === "") ||
  (Array.isArray(v) && v.length === 0);

const normalizeDigits = (s) =>
  String(s)
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/٫/g, ".")
    .trim();

const toNumberOrNaN = (v) => {
  const s = normalizeDigits(v);
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
};

class ProductService {
  constructor() {
    this.repository = productRepository;
  }

  _rethrowDuplicate(error) {
    if (error.code === 11000) {
      throw createError.Conflict("اسلاگ محصول تکراری است، دوباره تلاش کنید");
    }
    throw error;
  }

  async _deleteRelatedData(productIds) {
    for (let i = 0; i < productIds.length; i += DELETE_CHUNK) {
      const chunk = productIds.slice(i, i + DELETE_CHUNK);
      await Promise.all([
        ReviewModel.deleteMany({ productId: { $in: chunk } }),
        InteractionModel.deleteMany({ productId: { $in: chunk } }),
      ]).catch((error) =>
        logger.error(
          `Failed to delete related data of products: ${error.message}`,
        ),
      );
    }
  }

  async _generateUniqueSlug(
    title,
    { excludeId = null, reserved = new Set() } = {},
  ) {
    const base =
      SlugUtil.generate(title) || `product-${Date.now().toString(36)}`;
    const candidates = [
      base,
      ...Array.from(
        { length: SLUG_SUFFIX_TRIES },
        (_, i) => `${base}-${i + 2}`,
      ),
    ];

    const query = { slug: { $in: candidates } };
    if (excludeId) query._id = { $ne: excludeId };

    const rows = await ProductModel.find(query).select("slug").lean();
    const taken = new Set(rows.map((p) => p.slug));

    const free = candidates.find((s) => !taken.has(s) && !reserved.has(s));
    const slug = free || `${base}-${Date.now().toString(36)}`;
    reserved.add(slug);
    return slug;
  }

  async _getDefinitions(categoryId, cache) {
    const key = String(categoryId);
    if (cache && cache.has(key)) return cache.get(key);
    const definitions = await optionService.getCategoryOptions(categoryId);
    if (cache) cache.set(key, definitions);
    return definitions;
  }

  _coerceOption(def, value) {
    if (isEmptyValue(value)) return { missing: true };

    const label = `«${def.title}»`;
    const isObject = typeof value === "object";

    switch (def.type) {
      case "string": {
        if (isObject) return { error: `مقدار ${label} باید متن باشد` };
        return { value: String(value).trim() };
      }

      case "number": {
        if (isObject || typeof value === "boolean") {
          return { error: `مقدار ${label} باید عدد باشد` };
        }
        const n = typeof value === "number" ? value : toNumberOrNaN(value);
        if (!Number.isFinite(n))
          return { error: `مقدار ${label} باید عدد باشد` };
        if (def.min != null && n < def.min) {
          return { error: `مقدار ${label} نباید کمتر از ${def.min} باشد` };
        }
        if (def.max != null && n > def.max) {
          return { error: `مقدار ${label} نباید بیشتر از ${def.max} باشد` };
        }
        return { value: n };
      }

      case "boolean": {
        if (typeof value === "boolean") return { value };
        if (isObject)
          return { error: `مقدار ${label} باید true یا false باشد` };
        const s = String(value).trim().toLowerCase();
        if (s === "true" || s === "1") return { value: true };
        if (s === "false" || s === "0") return { value: false };
        return { error: `مقدار ${label} باید true یا false باشد` };
      }

      case "select": {
        if (isObject) return { error: `برای ${label} فقط یک مقدار مجاز است` };
        const v = String(value).trim();
        if (!def.values.includes(v)) {
          return {
            error: `مقدار ${label} باید یکی از این‌ها باشد: ${def.values.join("، ")}`,
          };
        }
        return { value: v };
      }

      case "multiselect": {
        const list = (Array.isArray(value) ? value : [value])
          .map((v) => String(v).trim())
          .filter(Boolean);
        const unique = [...new Set(list)];
        if (unique.length === 0) return { missing: true };
        const invalid = unique.filter((v) => !def.values.includes(v));
        if (invalid.length > 0) {
          return {
            error: `مقادیر نامعتبر برای ${label}: ${invalid.join("، ")} (مجاز: ${def.values.join("، ")})`,
          };
        }
        return { value: unique };
      }

      default:
        return { error: `نوع ویژگی ${label} پشتیبانی نمی‌شود` };
    }
  }

  async _validateOptions(categoryId, rawOptions, cache = null) {
    const definitions = await this._getDefinitions(categoryId, cache);
    const raw =
      rawOptions && typeof rawOptions === "object" && !Array.isArray(rawOptions)
        ? rawOptions
        : {};

    const known = new Set(definitions.map((d) => d.key));
    const errors = [];

    const unknown = Object.keys(raw).filter((k) => !known.has(k));
    if (unknown.length > 0) {
      errors.push(
        `ویژگی‌های نامعتبر برای این دسته‌بندی: ${unknown.join("، ")}`,
      );
    }

    const cleaned = {};
    for (const def of definitions) {
      const result = this._coerceOption(def, raw[def.key]);
      if (result.error) {
        errors.push(result.error);
      } else if (result.missing) {
        if (def.required) errors.push(`ویژگی «${def.title}» الزامی است`);
      } else {
        cleaned[def.key] = result.value;
      }
    }

    if (errors.length > 0) throw createError.BadRequest(errors.join(" | "));
    return cleaned;
  }

  async _resolveCategoryIds(categoryId) {
    const chain = await categoryService.getAncestorIds(categoryId);
    if (chain.length === 0) throw createError.NotFound("دسته‌بندی یافت نشد");
    const descendants = await categoryService.getDescendantIds(categoryId);
    return [chain[0], ...descendants];
  }

  _parseOptionParams(query) {
    const parsed = new Map();

    for (const [param, raw] of Object.entries(query)) {
      const match = OPTION_PARAM.exec(param);
      if (!match) continue;

      const [, key, bound] = match;
      const values = (Array.isArray(raw) ? raw : [raw])
        .flatMap((v) => String(v).split(","))
        .map((v) => v.trim())
        .filter(Boolean);
      if (values.length === 0) continue;

      const spec = parsed.get(key) || { eq: [] };
      if (bound) spec[bound] = values[0];
      else spec.eq.push(...values);
      parsed.set(key, spec);
    }

    return parsed;
  }

  _buildOptionCondition(def, { eq = [], min, max }) {
    const label = `«${def.title}»`;
    const hasRange = min !== undefined || max !== undefined;

    if (hasRange && def.type !== "number") {
      return { error: `فیلتر بازه‌ای برای ${label} پشتیبانی نمی‌شود` };
    }

    switch (def.type) {
      case "number": {
        const condition = {};

        if (eq.length > 0) {
          const nums = eq.map(toNumberOrNaN);
          if (nums.some(Number.isNaN)) {
            return { error: `مقدار فیلتر ${label} باید عدد باشد` };
          }
          condition.$in = nums;
        }
        if (min !== undefined) {
          const n = toNumberOrNaN(min);
          if (Number.isNaN(n)) {
            return { error: `حداقل فیلتر ${label} باید عدد باشد` };
          }
          condition.$gte = n;
        }
        if (max !== undefined) {
          const n = toNumberOrNaN(max);
          if (Number.isNaN(n)) {
            return { error: `حداکثر فیلتر ${label} باید عدد باشد` };
          }
          condition.$lte = n;
        }
        if (
          condition.$gte !== undefined &&
          condition.$lte !== undefined &&
          condition.$gte > condition.$lte
        ) {
          return { error: `حداقل ${label} نباید از حداکثر بیشتر باشد` };
        }
        return { condition };
      }

      case "boolean": {
        const bools = eq.map((v) => {
          const s = v.toLowerCase();
          if (s === "true" || s === "1") return true;
          if (s === "false" || s === "0") return false;
          return null;
        });
        if (bools.some((b) => b === null)) {
          return { error: `مقدار فیلتر ${label} باید true یا false باشد` };
        }
        return { condition: { $in: [...new Set(bools)] } };
      }

      case "select":
      case "multiselect": {
        const invalid = eq.filter((v) => !def.values.includes(v));
        if (invalid.length > 0) {
          return {
            error: `مقادیر نامعتبر برای فیلتر ${label}: ${invalid.join("، ")} (مجاز: ${def.values.join("، ")})`,
          };
        }
        return { condition: { $in: [...new Set(eq)] } };
      }

      default:
        return { condition: { $in: [...new Set(eq)] } };
    }
  }

  async _buildOptionFilters(categoryId, query) {
    const parsed = this._parseOptionParams(query);
    if (parsed.size === 0) return {};

    if (!isSet(categoryId)) {
      throw createError.BadRequest(
        "برای فیلتر بر اساس ویژگی‌ها، پارامتر category الزامی است",
      );
    }

    const definitions = await optionService.getCategoryOptions(categoryId);
    const filterable = new Map(
      definitions.filter((d) => d.isFilterable).map((d) => [d.key, d]),
    );

    const conditions = {};
    const errors = [];

    for (const [key, spec] of parsed) {
      const def = filterable.get(key);
      if (!def) {
        errors.push(
          `ویژگی «${key}» برای فیلتر در این دسته‌بندی مجاز نیست (مجاز: ${[...filterable.keys()].join("، ") || "هیچ‌کدام"})`,
        );
        continue;
      }
      const result = this._buildOptionCondition(def, spec);
      if (result.error) errors.push(result.error);
      else conditions[`options.${key}`] = result.condition;
    }

    if (errors.length > 0) throw createError.BadRequest(errors.join(" | "));
    return conditions;
  }

  async createProduct(productData) {
    const data = { ...productData };

    data.options = await this._validateOptions(data.categoryId, data.options);
    data.slug = await this._generateUniqueSlug(data.title);

    try {
      const created = await this.repository.create(data);
      searchService.syncProduct(created._id);
      return created;
    } catch (error) {
      this._rethrowDuplicate(error);
    }
  }

  async createBulk(productsData) {
    const cache = new Map();
    const reserved = new Set();
    const docs = [];
    const errors = [];

    for (const [index, item] of productsData.entries()) {
      try {
        const options = await this._validateOptions(
          item.categoryId,
          item.options,
          cache,
        );
        const slug = await this._generateUniqueSlug(item.title, { reserved });
        docs.push({ ...item, options, slug });
      } catch (error) {
        if (!error.status) throw error;
        errors.push(`ردیف ${index + 1} («${item.title}»): ${error.message}`);
      }
    }

    if (errors.length > 0) throw createError.BadRequest(errors.join(" | "));

    try {
      const inserted = await ProductModel.insertMany(docs);
      searchService.reindexAll().catch(() => {});
      return inserted;
    } catch (error) {
      this._rethrowDuplicate(error);
    }
  }

  async getProducts(query = {}) {
    const filter = {};

    if (isSet(query.category)) {
      const categoryIds = await this._resolveCategoryIds(query.category);
      filter.categoryId = { $in: categoryIds };
    }

    // Mongo به‌صورت پیش‌فرض محصولی را که «یکی» از کلمه‌ها را دارد برمی‌گرداند؛ اینجا همهٔ کلمه‌ها لازم‌اند.
    // اگر Meilisearch فعال باشد، شناسهٔ محصولات مرتبط (به ترتیب ارتباط) از آن گرفته می‌شود؛ وگرنه جستجوی متنی MongoDB.
    let relevanceIds = null;
    let textQuery = "";
    if (isSet(query.search)) {
      relevanceIds = await searchService.searchIds(query.search);
      if (relevanceIds) filter._id = { $in: relevanceIds };
      else {
        textQuery = toAllTermsSearch(query.search);
        if (textQuery) filter.$text = { $search: textQuery };
      }
    }

    const price = mongoRange(query.minPrice, query.maxPrice);
    if (price) filter.price = price;

    if (query.inStock === true || query.inStock === "true") {
      filter.stock = { $gt: 0 };
    }

    if (Array.isArray(query.tags) && query.tags.length > 0) {
      filter.tags = { $in: query.tags };
    }

    const createdAt = mongoDateRange(query.createdFrom, query.createdTo);
    if (createdAt) filter.createdAt = createdAt;

    Object.assign(
      filter,
      await this._buildOptionFilters(query.category, query),
    );

    const defaultSort = textQuery
      ? { score: { $meta: "textScore" } }
      : SORTS.newest;
    const sort = resolveSort(query.sort, SORTS, defaultSort);

    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(query.limit, 10) || 20, 1),
      MAX_LIMIT,
    );

    const populate = { path: "categoryId", select: "title slug" };

    // مرتب‌سازی «مرتبط‌ترین» با موتور جستجو: ترتیب ارتباط را بعد از اعمال بقیهٔ فیلترها حفظ می‌کنیم.
    if (relevanceIds && !isSet(query.sort)) {
      const all = await this.repository.findAll({ filter, page: 1, limit: 1000, sort: SORTS.newest, populate });
      const rank = new Map(relevanceIds.map((id, i) => [id, i]));
      const ordered = [...all.products].sort((a, b) => rank.get(String(a._id)) - rank.get(String(b._id)));
      const start = (page - 1) * limit;
      return { products: ordered.slice(start, start + limit), total: all.total, page, totalPages: Math.ceil(all.total / limit) };
    }

    return await this.repository.findAll({ filter, page, limit, sort, populate });
  }

  async getFilters({ category } = {}) {
    const match = {};
    let definitions = [];

    if (isSet(category)) {
      const categoryIds = await this._resolveCategoryIds(category);
      match.categoryId = { $in: categoryIds };

      const all = await optionService.getCategoryOptions(category);
      definitions = all
        .filter((d) => d.isFilterable)
        .slice(0, MAX_FACET_OPTIONS);
    }

    const facet = {
      price: [
        {
          $group: {
            _id: null,
            min: { $min: "$price" },
            max: { $max: "$price" },
          },
        },
      ],
      stats: [
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            inStock: {
              $sum: { $cond: [{ $gt: ["$stock", 0] }, 1, 0] },
            },
          },
        },
      ],
    };

    for (const def of definitions) {
      const path = `$options.${def.key}`;
      const exists = { [`options.${def.key}`]: { $exists: true } };

      facet[`o_${def.key}`] =
        def.type === "number"
          ? [
              { $match: exists },
              {
                $group: {
                  _id: null,
                  min: { $min: path },
                  max: { $max: path },
                },
              },
            ]
          : [
              { $match: exists },
              { $unwind: path },
              { $group: { _id: path, count: { $sum: 1 } } },
              { $sort: { count: -1, _id: 1 } },
              { $limit: MAX_FACET_VALUES },
            ];
    }

    const [result = {}] = await this.repository.aggregate([
      { $match: match },
      { $facet: facet },
    ]);

    const price = result.price?.[0];
    const stats = result.stats?.[0];

    const options = definitions.map((def) => {
      const rows = result[`o_${def.key}`] || [];
      const base = {
        key: def.key,
        title: def.title,
        type: def.type,
        unit: def.unit ?? null,
        inherited: Boolean(def.inherited),
      };

      if (def.type === "number") {
        return {
          ...base,
          min: rows[0]?.min ?? null,
          max: rows[0]?.max ?? null,
        };
      }

      if (def.type === "select" || def.type === "multiselect") {
        const counts = new Map(rows.map((r) => [r._id, r.count]));
        return {
          ...base,
          values: def.values.map((v) => ({
            value: v,
            count: counts.get(v) || 0,
          })),
        };
      }

      return {
        ...base,
        values: rows.map((r) => ({ value: r._id, count: r.count })),
      };
    });

    return {
      price: { min: price?.min ?? null, max: price?.max ?? null },
      totalProducts: stats?.total ?? 0,
      inStockCount: stats?.inStock ?? 0,
      options,
    };
  }

  async getProductById(id) {
    const product = await this.repository.findById(id);
    if (!product) throw createError.NotFound("محصول یافت نشد");
    return product;
  }

  async getProductBySlug(slug) {
    const product = await this.repository.findBySlug(slug);
    if (!product) throw createError.NotFound("محصول یافت نشد");
    return product;
  }

  async updateProduct(id, data) {
    if (!OBJECT_ID.test(String(id))) {
      throw createError.BadRequest("شناسه محصول نامعتبر است");
    }

    const existing = await ProductModel.findById(id).lean();
    if (!existing) throw createError.NotFound("محصول یافت نشد");

    const update = { ...data };
    const optionsProvided = update.options !== undefined;
    const categoryChanged =
      update.categoryId &&
      String(update.categoryId) !== String(existing.categoryId);

    if (optionsProvided || categoryChanged) {
      const targetCategory = update.categoryId || existing.categoryId;
      const rawOptions = optionsProvided
        ? update.options
        : existing.options || {};

      try {
        update.options = await this._validateOptions(
          targetCategory,
          rawOptions,
        );
      } catch (error) {
        if (!optionsProvided && error.status === 400) {
          throw createError.BadRequest(
            `با تغییر دسته‌بندی، ویژگی‌های فعلی محصول معتبر نیستند و باید options جدید هم ارسال شود. (${error.message})`,
          );
        }
        throw error;
      }
    }

    const mongoUpdate = { $set: update };

    if (update.title && update.title !== existing.title) {
      const newSlug = await this._generateUniqueSlug(update.title, {
        excludeId: id,
      });
      if (newSlug !== existing.slug) {
        update.slug = newSlug;
        mongoUpdate.$addToSet = { previousSlugs: existing.slug };
      }
    }

    try {
      const updated = await this.repository.update(id, mongoUpdate);
      searchService.syncProduct(id);
      return updated;
    } catch (error) {
      this._rethrowDuplicate(error);
    }
  }

  async deleteProduct(id) {
    const deleted = await this.repository.delete(id);
    if (!deleted) throw createError.NotFound("محصول یافت نشد");
    await this._deleteRelatedData([String(deleted._id)]);
    searchService.removeProduct(deleted._id);
    return deleted;
  }

  async resolveBulkDeleteTargets({ ids = [], all = false, category } = {}) {
    let filter;
    if (all) {
      filter = {};
      if (isSet(category)) {
        filter.categoryId = { $in: await this._resolveCategoryIds(category) };
      }
    } else {
      filter = { _id: { $in: ids } };
    }

    const docs = await ProductModel.find(filter).select("_id title").lean();

    if (!all) {
      const found = new Set(docs.map((d) => String(d._id)));
      const missing = ids.filter((id) => !found.has(String(id)));
      if (missing.length > 0) {
        throw createError.NotFound(
          `محصولات زیر یافت نشدند: ${missing.join("، ")}`,
        );
      }
    }

    if (docs.length === 0) {
      throw createError.NotFound("محصولی برای حذف وجود ندارد");
    }

    return {
      ids: docs.map((d) => String(d._id)),
      labels: docs.map((d) => d.title),
    };
  }

  async bulkDelete({ ids }) {
    let deleted = 0;

    for (let i = 0; i < ids.length; i += DELETE_CHUNK) {
      const chunk = ids.slice(i, i + DELETE_CHUNK);
      const result = await ProductModel.deleteMany({ _id: { $in: chunk } });
      deleted += result.deletedCount;
      await this._deleteRelatedData(chunk);
    }

    searchService.reindexAll().catch(() => {});
    return { requested: ids.length, deleted, skipped: [] };
  }
}

module.exports = new ProductService();
