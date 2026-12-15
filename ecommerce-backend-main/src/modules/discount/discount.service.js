const DiscountModel = require("./discount.model");
const UserModel = require("../user/user.model");
const createError = require("http-errors");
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
const DELETE_CHUNK = 500;
const CREATE_FIELDS = [
  "type",
  "value",
  "maxDiscount",
  "minOrderAmount",
  "maxUses",
  "expiresAt",
  "isActive",
  "userId",
];

const DISCOUNT_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  expires_asc: { expiresAt: 1 },
  expires_desc: { expiresAt: -1 },
  most_used: { usedCount: -1, createdAt: -1 },
};

const pick = (obj = {}, fields) =>
  Object.fromEntries(
    fields.filter((f) => obj[f] !== undefined).map((f) => [f, obj[f]]),
  );

class DiscountService {
  constructor() {
    this.model = DiscountModel;
  }

  _assertObjectId(id) {
    if (!OBJECT_ID.test(String(id))) {
      throw createError.BadRequest("شناسه کد تخفیف نامعتبر است");
    }
  }

  _normalizeCode(code) {
    return String(code || "")
      .trim()
      .toUpperCase();
  }

  async validateDiscount(code, userId, cartTotal) {
    const normalized = this._normalizeCode(code);
    if (!normalized) throw createError.BadRequest("کد تخفیف الزامی است");

    const total = Number(cartTotal);
    if (!Number.isFinite(total) || total <= 0) {
      throw createError.BadRequest("مبلغ سبد خرید نامعتبر است");
    }

    const discount = await this.model.findOne({
      code: normalized,
      isActive: true,
    });
    if (!discount) throw createError.NotFound("کد تخفیف معتبر نیست");

    if (new Date() > discount.expiresAt) {
      throw createError.BadRequest("کد تخفیف منقضی شده است");
    }

    if (discount.maxUses != null && discount.usedCount >= discount.maxUses) {
      throw createError.BadRequest(
        "ظرفیت استفاده از این کد تخفیف تمام شده است",
      );
    }

    if (discount.userId && String(discount.userId) !== String(userId)) {
      throw createError.Forbidden("این کد تخفیف برای شما معتبر نیست");
    }

    if (total < discount.minOrderAmount) {
      throw createError.BadRequest(
        `حداقل مبلغ سبد خرید برای استفاده از این کد ${discount.minOrderAmount.toLocaleString("fa-IR")} تومان است`,
      );
    }

    const discountAmount = this.calculateDiscount(discount, total);

    return {
      discount,
      discountAmount,
      finalAmount: total - discountAmount,
    };
  }

  calculateDiscount(discount, cartTotal) {
    if (discount.type === "percentage") {
      const amount = Math.floor((cartTotal * discount.value) / 100);
      return discount.maxDiscount
        ? Math.min(amount, discount.maxDiscount)
        : amount;
    }
    return Math.min(discount.value, cartTotal);
  }

  // رزرو atomic یک نوبت استفاده؛ تو دسته سفارش موقع checkout صدا زده می‌شه
  async reserveUsage(code) {
    const reserved = await this.model.findOneAndUpdate(
      {
        code: this._normalizeCode(code),
        isActive: true,
        expiresAt: { $gt: new Date() },
        $or: [
          { maxUses: null },
          { $expr: { $lt: ["$usedCount", "$maxUses"] } },
        ],
      },
      { $inc: { usedCount: 1 } },
      { new: true },
    );

    if (!reserved) {
      throw createError.Conflict(
        "ظرفیت استفاده از این کد تخفیف تمام شده یا کد دیگر معتبر نیست",
      );
    }
    return reserved;
  }

  // آزاد کردن رزرو (پرداخت ناموفق یا سفارش رهاشده)
  async releaseUsage(code) {
    await this.model.updateOne(
      { code: this._normalizeCode(code), usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } },
    );
  }

  async applyDiscount(code) {
    await this.model.updateOne(
      { code: this._normalizeCode(code) },
      { $inc: { usedCount: 1 } },
    );
  }

  async createDiscount(data) {
    const code = this._normalizeCode(data.code);

    if (data.userId) {
      const userExists = await UserModel.exists({ _id: data.userId });
      if (!userExists) throw createError.NotFound("کاربر مشخص‌شده یافت نشد");
    }

    const exists = await this.model.exists({ code });
    if (exists) throw createError.Conflict("این کد تخفیف قبلاً ثبت شده است");

    const payload = { ...pick(data, CREATE_FIELDS), code };
    if (payload.type === "fixed") delete payload.maxDiscount;

    try {
      return await this.model.create(payload);
    } catch (error) {
      if (error.code === 11000) {
        throw createError.Conflict("این کد تخفیف قبلاً ثبت شده است");
      }
      throw error;
    }
  }

  _buildListFilter(query = {}) {
    const filter = {};
    const and = [];
    const now = new Date();

    if (isSet(query.search)) {
      filter.code = {
        $regex: escapeRegex(String(query.search).toUpperCase()),
        $options: "i",
      };
    }
    if (isSet(query.type)) filter.type = query.type;
    if (typeof query.isActive === "boolean") filter.isActive = query.isActive;

    if (typeof query.expired === "boolean") {
      and.push({ expiresAt: query.expired ? { $lt: now } : { $gte: now } });
    }
    const expiresRange = mongoDateRange(query.expiresFrom, query.expiresTo);
    if (expiresRange) and.push({ expiresAt: expiresRange });

    if (typeof query.exhausted === "boolean") {
      and.push(
        query.exhausted
          ? {
              $expr: {
                $and: [
                  { $ne: ["$maxUses", null] },
                  { $gte: ["$usedCount", "$maxUses"] },
                ],
              },
            }
          : {
              $expr: {
                $or: [
                  { $eq: ["$maxUses", null] },
                  { $lt: ["$usedCount", "$maxUses"] },
                ],
              },
            },
      );
    }

    if (isSet(query.userId)) filter.userId = query.userId;
    else if (typeof query.forEveryone === "boolean") {
      filter.userId = query.forEveryone ? null : { $ne: null };
    }

    const createdAt = mongoDateRange(query.createdFrom, query.createdTo);
    if (createdAt) filter.createdAt = createdAt;

    if (and.length > 0) filter.$and = and;
    return filter;
  }

  async getAllDiscounts(query = {}) {
    const filter = this._buildListFilter(query);
    const sort = resolveSort(query.sort, DISCOUNT_SORTS, DISCOUNT_SORTS.newest);
    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      query.limit,
    );

    const [discounts, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(size),
      this.model.countDocuments(filter),
    ]);

    return {
      discounts,
      pagination: formatPaginationData(total, currentPage, size),
    };
  }

  async toggleDiscount(id) {
    this._assertObjectId(id);
    const discount = await this.model.findById(id);
    if (!discount) throw createError.NotFound("کد تخفیف یافت نشد");
    discount.isActive = !discount.isActive;
    await discount.save();
    return discount;
  }

  async deleteDiscount(id) {
    this._assertObjectId(id);
    const discount = await this.model.findByIdAndDelete(id);
    if (!discount) throw createError.NotFound("کد تخفیف یافت نشد");
    return true;
  }

  async resolveBulkDeleteTargets({ ids = [], all = false, expired } = {}) {
    let filter;
    if (all) {
      filter = {};
      if (typeof expired === "boolean") {
        const now = new Date();
        filter.expiresAt = expired ? { $lt: now } : { $gte: now };
      }
    } else {
      filter = { _id: { $in: ids } };
    }

    const docs = await this.model.find(filter).select("_id code").lean();

    if (!all) {
      const found = new Set(docs.map((d) => String(d._id)));
      const missing = ids.filter((id) => !found.has(String(id)));
      if (missing.length > 0) {
        throw createError.NotFound(
          `کدهای تخفیف زیر یافت نشدند: ${missing.join("، ")}`,
        );
      }
    }

    if (docs.length === 0) {
      throw createError.NotFound("کد تخفیفی برای حذف وجود ندارد");
    }

    return {
      ids: docs.map((d) => String(d._id)),
      labels: docs.map((d) => d.code),
    };
  }

  async bulkDelete({ ids }) {
    let deleted = 0;
    for (let i = 0; i < ids.length; i += DELETE_CHUNK) {
      const chunk = ids.slice(i, i + DELETE_CHUNK);
      const result = await this.model.deleteMany({ _id: { $in: chunk } });
      deleted += result.deletedCount;
    }
    return { requested: ids.length, deleted, skipped: [] };
  }
}

module.exports = new DiscountService();
