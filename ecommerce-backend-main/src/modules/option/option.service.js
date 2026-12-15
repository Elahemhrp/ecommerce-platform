const OptionModel = require("./option.model");
const CategoryModel = require("../category/category.model");
const ProductModel = require("../product/product.model");
const createError = require("http-errors");
const {
  getPaginationParams,
  formatPaginationData,
} = require("../../shared/utils/pagination");
const {
  isSet,
  escapeRegex,
  resolveSort,
} = require("../../shared/utils/query.util");

const MAX_LIMIT = 100;
const SELECT_TYPES = ["select", "multiselect"];
const NUMBER_ONLY_FIELDS = ["min", "max", "unit"];
const UPDATABLE_FIELDS = [
  "title",
  "values",
  "unit",
  "min",
  "max",
  "guide",
  "required",
  "isFilterable",
  "order",
];

const OPTION_SORTS = {
  order: { order: 1, createdAt: 1 },
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  title: { title: 1 },
};

class OptionService {
  _assertObjectId(id, label) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(id))) {
      throw createError.BadRequest(`${label} نامعتبر است`);
    }
  }

  _stripNullish(data) {
    return Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== null && v !== undefined),
    );
  }

  _normalizeByType(type, data) {
    const cleaned = { ...data };
    if (type !== "number") {
      NUMBER_ONLY_FIELDS.forEach((field) => delete cleaned[field]);
    }
    if (!SELECT_TYPES.includes(type)) delete cleaned.values;
    return cleaned;
  }

  async _findOrFail(id) {
    this._assertObjectId(id, "شناسه ویژگی");
    const option = await OptionModel.findById(id);
    if (!option) throw createError.NotFound("ویژگی یافت نشد");
    return option;
  }

  async _getAncestorIds(categoryId) {
    const ids = [];
    const visited = new Set();
    let currentId = categoryId;

    while (currentId && !visited.has(String(currentId))) {
      visited.add(String(currentId));
      const category = await CategoryModel.findById(currentId)
        .select("_id parent")
        .lean();
      if (!category) break;
      ids.push(category._id);
      currentId = category.parent;
    }

    if (ids.length === 0) throw createError.NotFound("دسته‌بندی یافت نشد");
    return ids;
  }

  async _getDescendantIds(categoryId) {
    const result = [];
    const visited = new Set([String(categoryId)]);
    let frontier = [categoryId];

    while (frontier.length > 0) {
      const children = await CategoryModel.find({ parent: { $in: frontier } })
        .select("_id")
        .lean();

      frontier = [];
      for (const child of children) {
        if (!visited.has(String(child._id))) {
          visited.add(String(child._id));
          result.push(child._id);
          frontier.push(child._id);
        }
      }
    }

    return result;
  }

  async _countUsage(option, valueFilter, subtreeCache = null) {
    const cacheKey = String(option.category);
    let subtree = subtreeCache ? subtreeCache.get(cacheKey) : undefined;

    if (!subtree) {
      subtree = [
        option.category,
        ...(await this._getDescendantIds(option.category)),
      ];
      if (subtreeCache) subtreeCache.set(cacheKey, subtree);
    }

    return await ProductModel.countDocuments({
      categoryId: { $in: subtree },
      [`options.${option.key}`]:
        valueFilter === undefined ? { $exists: true } : valueFilter,
    });
  }

  async createOption(data) {
    this._assertObjectId(data.category, "شناسه دسته‌بندی");
    const key = String(data.key).trim().toLowerCase();

    const ancestorIds = await this._getAncestorIds(data.category);
    const descendantIds = await this._getDescendantIds(data.category);

    const conflict = await OptionModel.findOne({
      key,
      category: { $in: [...ancestorIds, ...descendantIds] },
    })
      .select("category")
      .lean();

    if (conflict) {
      const sameCategory = String(conflict.category) === String(data.category);
      throw createError.Conflict(
        sameCategory
          ? "این کلید ویژگی قبلاً برای این دسته‌بندی ثبت شده است"
          : "این کلید قبلاً در یکی از دسته‌های والد یا زیرمجموعه تعریف شده است",
      );
    }

    const payload = this._normalizeByType(
      data.type,
      this._stripNullish({ ...data, key }),
    );

    try {
      return await OptionModel.create(payload);
    } catch (error) {
      if (error.code === 11000) {
        throw createError.Conflict(
          "این کلید ویژگی قبلاً برای این دسته‌بندی ثبت شده است",
        );
      }
      throw error;
    }
  }

  // Same cleaning as a single create, used for every row of a bulk create
  _buildPayload(data) {
    const key = String(data.key).trim().toLowerCase();
    return this._normalizeByType(
      data.type,
      this._stripNullish({ ...data, key }),
    );
  }

  async _getCategoryRelations(categoryId, cache) {
    const cacheKey = String(categoryId);
    if (cache.has(cacheKey)) return cache.get(cacheKey);

    const ancestorIds = await this._getAncestorIds(categoryId);
    const descendantIds = await this._getDescendantIds(categoryId);

    const relations = {
      ancestors: new Set(ancestorIds.map(String)),
      relatedIds: [...ancestorIds, ...descendantIds],
    };
    cache.set(cacheKey, relations);
    return relations;
  }

  // All rows are checked first. Nothing is saved if one row fails
  async createBulk(optionsData) {
    const relationsCache = new Map();
    const rows = [];
    const errors = [];

    for (const [index, item] of optionsData.entries()) {
      const label = `ردیف ${index + 1} («${item?.title}»)`;

      try {
        this._assertObjectId(item.category, "شناسه دسته‌بندی");
        const payload = this._buildPayload(item);
        const relations = await this._getCategoryRelations(
          item.category,
          relationsCache,
        );

        const conflict = await OptionModel.findOne({
          key: payload.key,
          category: { $in: relations.relatedIds },
        })
          .select("category")
          .lean();

        if (conflict) {
          const sameCategory =
            String(conflict.category) === String(item.category);
          throw createError.Conflict(
            sameCategory
              ? "این کلید ویژگی قبلاً برای این دسته‌بندی ثبت شده است"
              : "این کلید قبلاً در یکی از دسته‌های والد یا زیرمجموعه تعریف شده است",
          );
        }

        try {
          await new OptionModel(payload).validate();
        } catch (validationError) {
          if (validationError.name !== "ValidationError") throw validationError;
          throw createError.BadRequest(
            Object.values(validationError.errors)
              .map((e) => e.message)
              .join("، "),
          );
        }

        rows.push({ label, payload, ancestors: relations.ancestors });
      } catch (error) {
        if (!error.status) throw error;
        errors.push(`${label}: ${error.message}`);
      }
    }

    // The same key must not appear twice in one category or in related categories
    const rowsByKey = new Map();
    for (const row of rows) {
      const sameKeyRows = rowsByKey.get(row.payload.key) || [];

      for (const other of sameKeyRows) {
        const rowCategory = String(row.payload.category);
        const otherCategory = String(other.payload.category);
        const related =
          rowCategory === otherCategory ||
          row.ancestors.has(otherCategory) ||
          other.ancestors.has(rowCategory);

        if (related) {
          errors.push(
            `${row.label}: کلید «${row.payload.key}» با ${other.label} تداخل دارد (همان دسته یا دسته والد و زیرمجموعه)`,
          );
          break;
        }
      }

      sameKeyRows.push(row);
      rowsByKey.set(row.payload.key, sameKeyRows);
    }

    if (errors.length > 0) throw createError.BadRequest(errors.join(" | "));

    try {
      return await OptionModel.insertMany(rows.map((row) => row.payload));
    } catch (error) {
      if (error.code === 11000) {
        throw createError.Conflict(
          "یکی از کلیدها هم‌زمان با درخواست دیگری ثبت شد؛ دوباره تلاش کنید",
        );
      }
      throw error;
    }
  }

  async getCategoryOptions(categoryId, filters = {}) {
    this._assertObjectId(categoryId, "شناسه دسته‌بندی");

    const chain = await this._getAncestorIds(categoryId);
    const depthOf = new Map(
      chain.map((id, index) => [String(id), chain.length - 1 - index]),
    );

    const options = await OptionModel.find({ category: { $in: chain } }).lean();

    const byKey = new Map();
    for (const option of options) {
      const current = byKey.get(option.key);
      if (
        !current ||
        depthOf.get(String(option.category)) >
          depthOf.get(String(current.category))
      ) {
        byKey.set(option.key, option);
      }
    }

    let result = [...byKey.values()]
      .map((option) => ({
        ...option,
        inherited: String(option.category) !== String(categoryId),
      }))
      .sort(
        (a, b) =>
          depthOf.get(String(a.category)) - depthOf.get(String(b.category)) ||
          a.order - b.order ||
          new Date(a.createdAt) - new Date(b.createdAt),
      );

    if (typeof filters.isFilterable === "boolean") {
      result = result.filter((o) => o.isFilterable === filters.isFilterable);
    }
    if (typeof filters.required === "boolean") {
      result = result.filter((o) => o.required === filters.required);
    }

    return result;
  }

  async getAllOptions(query = {}) {
    const filter = {};

    if (isSet(query.category)) {
      this._assertObjectId(query.category, "شناسه دسته‌بندی");
      filter.category = query.category;
    }
    if (isSet(query.type)) filter.type = query.type;
    if (typeof query.required === "boolean") filter.required = query.required;
    if (typeof query.isFilterable === "boolean") {
      filter.isFilterable = query.isFilterable;
    }
    if (isSet(query.search)) {
      const regex = { $regex: escapeRegex(query.search), $options: "i" };
      filter.$or = [{ title: regex }, { key: regex }];
    }

    const sort = resolveSort(query.sort, OPTION_SORTS, OPTION_SORTS.newest);
    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      Math.min(parseInt(query.limit, 10) || 20, MAX_LIMIT),
    );

    const [options, total] = await Promise.all([
      OptionModel.find(filter)
        .populate("category", "title slug")
        .sort(sort)
        .skip(skip)
        .limit(size),
      OptionModel.countDocuments(filter),
    ]);

    return {
      options,
      pagination: formatPaginationData(total, currentPage, size),
    };
  }

  async getOptionById(id) {
    this._assertObjectId(id, "شناسه ویژگی");
    const option = await OptionModel.findById(id).populate(
      "category",
      "title slug",
    );
    if (!option) throw createError.NotFound("ویژگی یافت نشد");
    return option;
  }

  async updateOption(id, data) {
    const option = await this._findOrFail(id);

    const incoming = {};
    for (const field of UPDATABLE_FIELDS) {
      if (data[field] !== undefined) incoming[field] = data[field];
    }

    const cleaned = this._normalizeByType(option.type, incoming);

    if (cleaned.values !== undefined) {
      const newValues = [
        ...new Set(cleaned.values.map((v) => String(v).trim()).filter(Boolean)),
      ];
      if (newValues.length === 0) {
        throw createError.BadRequest("لیست مقادیر مجاز نمی‌تواند خالی باشد");
      }

      const removed = Array.from(option.values).filter(
        (v) => !newValues.includes(v),
      );
      if (removed.length > 0) {
        const used = await this._countUsage(option, { $in: removed });
        if (used > 0) {
          throw createError.Conflict(
            `برخی از مقادیر حذف‌شده روی ${used} محصول استفاده شده‌اند`,
          );
        }
      }
      cleaned.values = newValues;
    }

    const nextMin = cleaned.min !== undefined ? cleaned.min : option.min;
    const nextMax = cleaned.max !== undefined ? cleaned.max : option.max;
    if (nextMin != null && nextMax != null && nextMin > nextMax) {
      throw createError.BadRequest("حداقل نمی‌تواند از حداکثر بیشتر باشد");
    }

    for (const [field, value] of Object.entries(cleaned)) {
      option.set(field, value === null ? undefined : value);
    }

    return await option.save();
  }

  async deleteOption(id) {
    const option = await this._findOrFail(id);

    const used = await this._countUsage(option);
    if (used > 0) {
      throw createError.Conflict(
        `این ویژگی روی ${used} محصول استفاده شده و قابل حذف نیست`,
      );
    }

    await option.deleteOne();
    return true;
  }

  async resolveBulkDeleteTargets({ ids = [], all = false, category } = {}) {
    let filter;
    if (all) filter = isSet(category) ? { category } : {};
    else filter = { _id: { $in: ids } };

    const docs = await OptionModel.find(filter).select("_id title key").lean();

    if (!all) {
      const found = new Set(docs.map((d) => String(d._id)));
      const missing = ids.filter((id) => !found.has(String(id)));
      if (missing.length > 0) {
        throw createError.NotFound(
          `ویژگی‌های زیر یافت نشدند: ${missing.join("، ")}`,
        );
      }
    }

    if (docs.length === 0) {
      throw createError.NotFound("ویژگی‌ای برای حذف وجود ندارد");
    }

    return {
      ids: docs.map((d) => String(d._id)),
      labels: docs.map((d) => `${d.title} (${d.key})`),
    };
  }

  async bulkDelete({ ids }) {
    const options = await OptionModel.find({ _id: { $in: ids } })
      .select("_id title key category")
      .lean();

    const subtreeCache = new Map();
    const deletableIds = [];
    const skipped = [];

    for (const option of options) {
      const used = await this._countUsage(option, undefined, subtreeCache);
      if (used > 0) {
        skipped.push({
          id: String(option._id),
          title: `${option.title} (${option.key})`,
          reason: `روی ${used} محصول استفاده شده است`,
        });
      } else {
        deletableIds.push(option._id);
      }
    }

    if (deletableIds.length > 0) {
      await OptionModel.deleteMany({ _id: { $in: deletableIds } });
    }

    return {
      requested: ids.length,
      deleted: deletableIds.length,
      skipped,
    };
  }
}

module.exports = new OptionService();
