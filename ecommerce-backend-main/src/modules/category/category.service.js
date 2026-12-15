const CategoryModel = require("./category.model");
const ProductModel = require("../product/product.model");
const OptionModel = require("../option/option.model");
const SlugUtil = require("../../shared/utils/slug.util");
const logger = require("../../shared/utils/logger");
const createError = require("http-errors");
const { Types } = require("mongoose");
const {
  getPaginationParams,
  formatPaginationData,
} = require("../../shared/utils/pagination");
const {
  isSet,
  escapeRegex,
  resolveSort,
  mongoDateRange,
} = require("../../shared/utils/query.util");

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const SLUG_SUFFIX_TRIES = 30;
const CREATE_FIELDS = [
  "title",
  "description",
  "image",
  "order",
  "metaTitle",
  "metaDescription",
];
const UPDATE_FIELDS = [...CREATE_FIELDS, "isActive"];

const CATEGORY_SORTS = {
  order: { order: 1, createdAt: 1 },
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  title: { title: 1 },
};

const pick = (obj = {}, fields) =>
  Object.fromEntries(
    fields.filter((f) => obj[f] !== undefined).map((f) => [f, obj[f]]),
  );

class CategoryService {
  constructor() {
    this.model = CategoryModel;
  }

  _assertObjectId(id, label = "شناسه دسته‌بندی") {
    if (!OBJECT_ID.test(String(id))) {
      throw createError.BadRequest(`${label} نامعتبر است`);
    }
  }

  _normalizeParent(parent) {
    if (parent === undefined) return undefined;
    if (parent === null || parent === "") return null;
    this._assertObjectId(parent, "شناسه دسته‌بندی والد");
    return String(parent);
  }

  _rethrowDuplicate(error) {
    if (error.code === 11000) {
      throw createError.Conflict(
        "اسلاگ دسته‌بندی تکراری است، دوباره تلاش کنید",
      );
    }
    throw error;
  }

  _buildListFilter(query = {}, { onlyActive = false } = {}) {
    const filter = {};

    if (onlyActive) filter.isActive = true;
    else if (typeof query.isActive === "boolean") {
      filter.isActive = query.isActive;
    }

    if (query.parent === "root") filter.parent = null;
    else if (isSet(query.parent)) filter.parent = query.parent;

    if (isSet(query.search)) {
      filter.title = { $regex: escapeRegex(query.search), $options: "i" };
    }

    const createdAt = mongoDateRange(query.createdFrom, query.createdTo);
    if (createdAt) filter.createdAt = createdAt;

    return filter;
  }

  async _generateUniqueSlug(
    title,
    { excludeId = null, reserved = new Set() } = {},
  ) {
    const base =
      SlugUtil.generate(title) || `category-${Date.now().toString(36)}`;
    const candidates = [
      base,
      ...Array.from(
        { length: SLUG_SUFFIX_TRIES },
        (_, i) => `${base}-${i + 2}`,
      ),
    ];

    const query = {
      $or: [
        { slug: { $in: candidates } },
        { previousSlugs: { $in: candidates } },
      ],
    };
    if (excludeId) query._id = { $ne: excludeId };

    const rows = await this.model
      .find(query)
      .select("slug previousSlugs")
      .lean();
    const taken = new Set(
      rows.flatMap((c) => [c.slug, ...(c.previousSlugs || [])]),
    );

    const free = candidates.find((s) => !taken.has(s) && !reserved.has(s));
    const slug = free || `${base}-${Date.now().toString(36)}`;
    reserved.add(slug);
    return slug;
  }

  // شناسه خود دسته و تمام والدهای آن (از پایین به بالا)
  async getAncestorIds(categoryId) {
    const ids = [];
    const visited = new Set();
    let currentId = categoryId;

    while (currentId && !visited.has(String(currentId))) {
      visited.add(String(currentId));
      const category = await this.model
        .findById(currentId)
        .select("_id parent")
        .lean();
      if (!category) break;
      ids.push(category._id);
      currentId = category.parent;
    }

    return ids;
  }

  // شناسه تمام زیرمجموعه‌ها (بدون خود دسته)
  async getDescendantIds(categoryId) {
    const result = [];
    const visited = new Set([String(categoryId)]);
    let frontier = [categoryId];

    while (frontier.length > 0) {
      const children = await this.model
        .find({ parent: { $in: frontier } })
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

  async _buildNewCategory(data = {}, reserved = new Set()) {
    const fields = pick(data, CREATE_FIELDS);

    const title = String(fields.title || "").trim();
    if (!title) throw createError.BadRequest("عنوان دسته‌بندی الزامی است");
    fields.title = title;

    const parent = this._normalizeParent(data.parent);
    if (parent) {
      const parentExists = await this.model.exists({ _id: parent });
      if (!parentExists) throw createError.NotFound("دسته‌بندی والد یافت نشد");
    }

    const duplicate = await this.model.exists({
      parent: parent || null,
      title,
    });
    if (duplicate) {
      throw createError.Conflict(
        "در این سطح، دسته‌بندی با این عنوان از قبل وجود دارد",
      );
    }

    fields.parent = parent || null;
    fields.slug = await this._generateUniqueSlug(title, { reserved });
    return fields;
  }

  async _assertParentChangeAllowed(category, newParentId) {
    const subtreeIds = [
      category._id,
      ...(await this.getDescendantIds(category._id)),
    ];

    if (newParentId) {
      if (subtreeIds.some((sid) => String(sid) === String(newParentId))) {
        throw createError.BadRequest(
          "دسته‌بندی نمی‌تواند زیرمجموعه خودش یا زیرمجموعه‌های خودش باشد",
        );
      }
      const parentExists = await this.model.exists({ _id: newParentId });
      if (!parentExists) throw createError.NotFound("دسته‌بندی والد یافت نشد");
    }

    const productCount = await ProductModel.countDocuments({
      categoryId: { $in: subtreeIds },
    });
    if (productCount > 0) {
      throw createError.Conflict(
        `این دسته‌بندی (یا زیرمجموعه‌هایش) ${productCount} محصول دارد و والدش قابل تغییر نیست`,
      );
    }

    if (newParentId) {
      const ancestorIds = await this.getAncestorIds(newParentId);
      const [subtreeKeys, ancestorKeys] = await Promise.all([
        OptionModel.distinct("key", { category: { $in: subtreeIds } }),
        OptionModel.distinct("key", { category: { $in: ancestorIds } }),
      ]);
      const clash = subtreeKeys.filter((key) => ancestorKeys.includes(key));
      if (clash.length > 0) {
        throw createError.Conflict(
          `کلید ویژگی‌های ${clash.join("، ")} با دسته‌های والد جدید تداخل دارند`,
        );
      }
    }
  }

  async createCategory(data) {
    const fields = await this._buildNewCategory(data);
    try {
      return await this.model.create(fields);
    } catch (error) {
      this._rethrowDuplicate(error);
    }
  }

  async createBulk(categoriesData) {
    const reserved = new Set();
    const seen = new Set();
    const docs = [];
    const errors = [];

    for (const [index, item] of categoriesData.entries()) {
      try {
        const doc = await this._buildNewCategory(item, reserved);

        const key = `${doc.parent || ""}|${doc.title}`;
        if (seen.has(key)) {
          throw createError.Conflict(
            "این دسته‌بندی در همین درخواست تکراری است",
          );
        }
        seen.add(key);

        docs.push(doc);
      } catch (error) {
        if (!error.status) throw error;
        errors.push(`ردیف ${index + 1} («${item?.title}»): ${error.message}`);
      }
    }

    if (errors.length > 0) throw createError.BadRequest(errors.join(" | "));

    try {
      return await this.model.insertMany(docs);
    } catch (error) {
      this._rethrowDuplicate(error);
    }
  }

  // لیست عمومی: فقط دسته‌های فعال، بدون صفحه‌بندی (برای ساخت درخت منو)
  async getAllCategories(query = {}) {
    const filter = this._buildListFilter(query, { onlyActive: true });
    return await this.model
      .find(filter)
      .populate("parent", "title slug")
      .sort(CATEGORY_SORTS.order);
  }

  // لیست ادمین: همه دسته‌ها با فیلتر و صفحه‌بندی
  async getAdminCategories(query = {}) {
    const filter = this._buildListFilter(query);
    const sort = resolveSort(query.sort, CATEGORY_SORTS, CATEGORY_SORTS.order);
    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      query.limit,
    );

    const [categories, total] = await Promise.all([
      this.model
        .find(filter)
        .populate("parent", "title slug")
        .sort(sort)
        .skip(skip)
        .limit(size),
      this.model.countDocuments(filter),
    ]);

    return {
      categories,
      pagination: formatPaginationData(total, currentPage, size),
    };
  }

  async getCategoryById(id) {
    this._assertObjectId(id);
    const category = await this.model
      .findById(id)
      .populate("parent", "title slug");
    if (!category) throw createError.NotFound("دسته‌بندی یافت نشد");
    return category;
  }

  async getCategoryBySlug(slug) {
    // اول اسلاگ فعلی؛ اگر نبود اسلاگ‌های قبلی (دسته‌ای که عنوانش عوض شده).
    // دسته‌ی برگشتی اسلاگ جدید را دارد و فرانت می‌تواند کاربر را به آدرس درست ببرد.
    const category =
      (await this.model.findOne({ slug, isActive: true })) ||
      (await this.model.findOne({ previousSlugs: slug, isActive: true }));
    if (!category) throw createError.NotFound("دسته‌بندی یافت نشد");
    return category;
  }

  async getChildren(parentId) {
    this._assertObjectId(parentId);
    return await this.model
      .find({ parent: parentId, isActive: true })
      .sort({ order: 1 });
  }

  async updateCategory(id, data = {}) {
    this._assertObjectId(id);
    const category = await this.model.findById(id);
    if (!category) throw createError.NotFound("دسته‌بندی یافت نشد");

    const update = pick(data, UPDATE_FIELDS);

    if (update.title !== undefined) {
      update.title = String(update.title).trim();
      if (!update.title) {
        throw createError.BadRequest("عنوان دسته‌بندی نمی‌تواند خالی باشد");
      }
    }

    const parentProvided = data.parent !== undefined;
    const newParent = parentProvided
      ? this._normalizeParent(data.parent)
      : undefined;
    const parentChanged =
      parentProvided &&
      String(newParent || "") !== String(category.parent || "");

    if (parentChanged) {
      await this._assertParentChangeAllowed(category, newParent);
      update.parent = newParent;
    }

    const titleChanged =
      update.title !== undefined && update.title !== category.title;

    if (titleChanged || parentChanged) {
      const targetParent = parentChanged ? newParent : category.parent;
      const duplicate = await this.model.exists({
        _id: { $ne: id },
        parent: targetParent || null,
        title: update.title ?? category.title,
      });
      if (duplicate) {
        throw createError.Conflict(
          "در این سطح، دسته‌بندی با این عنوان از قبل وجود دارد",
        );
      }
    }

    if (titleChanged) {
      const newSlug = await this._generateUniqueSlug(update.title, {
        excludeId: id,
      });
      if (newSlug !== category.slug) {
        update.slug = newSlug;
        // اسلاگ قبلی نگه داشته می‌شود؛ اگر اسلاگ جدید قبلاً مال همین دسته بوده از لیست قبلی‌ها خارج می‌شود
        update.previousSlugs = [
          ...new Set([
            ...(category.previousSlugs || []).filter((s) => s !== newSlug),
            category.slug,
          ]),
        ];
      }
    }

    if (Object.keys(update).length === 0) return this.getCategoryById(id);

    try {
      return await this.model
        .findByIdAndUpdate(
          id,
          { $set: update },
          { new: true, runValidators: true },
        )
        .populate("parent", "title slug");
    } catch (error) {
      this._rethrowDuplicate(error);
    }
  }

  async deleteCategory(id) {
    this._assertObjectId(id);
    const category = await this.model.findById(id);
    if (!category) throw createError.NotFound("دسته‌بندی یافت نشد");

    const hasChildren = await this.model.exists({ parent: id });
    if (hasChildren) {
      throw createError.BadRequest(
        "ابتدا باید زیردسته‌های این دسته‌بندی را حذف کنید",
      );
    }

    const productCount = await ProductModel.countDocuments({ categoryId: id });
    if (productCount > 0) {
      throw createError.Conflict(
        `این دسته‌بندی ${productCount} محصول دارد و قابل حذف نیست`,
      );
    }

    await category.deleteOne();

    // ویژگی‌های دسته بدون دسته بی‌معنی‌اند
    await OptionModel.deleteMany({ category: id }).catch((error) =>
      logger.error(
        `Failed to delete options of category ${id}: ${error.message}`,
      ),
    );

    return true;
  }

  // مرحله اول حذف گروهی: مشخص کردن هدف (بدون حذف)
  async resolveBulkDeleteTargets({ ids = [], all = false } = {}) {
    const filter = all ? {} : { _id: { $in: ids } };
    const docs = await this.model.find(filter).select("_id title").lean();

    if (!all) {
      const found = new Set(docs.map((d) => String(d._id)));
      const missing = ids.filter((id) => !found.has(String(id)));
      if (missing.length > 0) {
        throw createError.NotFound(
          `دسته‌بندی‌های زیر یافت نشدند: ${missing.join("، ")}`,
        );
      }
    }

    if (docs.length === 0) {
      throw createError.NotFound("دسته‌بندی‌ای برای حذف وجود ندارد");
    }

    return {
      ids: docs.map((d) => String(d._id)),
      labels: docs.map((d) => d.title),
    };
  }

  // مرحله دوم: حذف واقعی؛ عمیق‌ترین دسته‌ها اول، دسته‌های دارای محصول یا زیردسته‌ی حذف‌نشده رد می‌شن
  async bulkDelete({ ids }) {
    const all = await this.model.find().select("_id parent title").lean();
    const byId = new Map(all.map((c) => [String(c._id), c]));

    const childrenOf = new Map();
    for (const c of all) {
      if (!c.parent) continue;
      const parentId = String(c.parent);
      if (!childrenOf.has(parentId)) childrenOf.set(parentId, []);
      childrenOf.get(parentId).push(String(c._id));
    }

    const depthOf = (id) => {
      let depth = 0;
      const seen = new Set([id]);
      let current = byId.get(id)?.parent;
      while (current && !seen.has(String(current))) {
        seen.add(String(current));
        depth += 1;
        current = byId.get(String(current))?.parent;
      }
      return depth;
    };

    const ordered = ids
      .filter((id) => byId.has(id))
      .sort((a, b) => depthOf(b) - depthOf(a));

    const counts = await ProductModel.aggregate([
      {
        $match: {
          categoryId: { $in: ordered.map((id) => new Types.ObjectId(id)) },
        },
      },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]);
    const productCount = new Map(counts.map((r) => [String(r._id), r.count]));

    const deletable = new Set();
    const skipped = [];

    for (const id of ordered) {
      const category = byId.get(id);
      const products = productCount.get(id) || 0;

      if (products > 0) {
        skipped.push({
          id,
          title: category.title,
          reason: `دارای ${products} محصول است`,
        });
        continue;
      }

      const blocking = (childrenOf.get(id) || []).filter(
        (childId) => !deletable.has(childId),
      );
      if (blocking.length > 0) {
        skipped.push({
          id,
          title: category.title,
          reason: "دارای زیردسته‌ای است که حذف نمی‌شود",
        });
        continue;
      }

      deletable.add(id);
    }

    const deletableIds = [...deletable];
    if (deletableIds.length > 0) {
      await this.model.deleteMany({ _id: { $in: deletableIds } });
      await OptionModel.deleteMany({
        category: { $in: deletableIds },
      }).catch((error) =>
        logger.error(
          `Failed to delete options of categories: ${error.message}`,
        ),
      );
    }

    return { requested: ids.length, deleted: deletableIds.length, skipped };
  }
}

module.exports = new CategoryService();
