const ReviewModel = require("./review.model");
const ProductModel = require("../product/product.model");
const { Order, OrderItem } = require("../order/order.model");
const interactionService = require("../interaction/interaction.service");
const logger = require("../../shared/utils/logger");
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
const { Types } = require("mongoose");

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const STATUSES = ["pending", "approved", "rejected"];
const DELETE_CHUNK = 500;

const REVIEW_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  rating_desc: { rating: -1, createdAt: -1 },
  rating_asc: { rating: 1, createdAt: -1 },
};
const DEFAULT_PRODUCT_SORT = { isVerifiedPurchase: -1, createdAt: -1 };

const truncate = (text, length) =>
  text.length > length ? `${text.slice(0, length)}…` : text;

class ReviewService {
  constructor() {
    this.model = ReviewModel;
    this.interaction = interactionService;
  }

  _toObjectId(id, label = "شناسه محصول") {
    // isValid رشته‌های ۱۲ کاراکتری دلخواه را هم قبول می‌کند، پس regex
    if (!OBJECT_ID.test(String(id))) {
      throw createError.BadRequest(`${label} نامعتبر است`);
    }
    return new Types.ObjectId(id);
  }

  // فقط کسی که این محصول را در سفارش با پرداخت موفق داشته
  async _hasPurchased(userId, productId) {
    try {
      const order = await Order.findOne({
        where: { userId: userId.toString(), paymentStatus: "success" },
        attributes: ["id"],
        include: [
          {
            model: OrderItem,
            as: "items",
            where: { productId: productId.toString() },
            attributes: ["id"],
            required: true,
          },
        ],
      });
      return !!order;
    } catch (error) {
      logger.error(`Verified purchase check failed: ${error.message}`);
      return false;
    }
  }

  async addReview(userId, productId, rating, comment) {
    const productObjectId = this._toObjectId(productId);

    const productExists = await ProductModel.exists({ _id: productObjectId });
    if (!productExists) throw createError.NotFound("محصول یافت نشد");

    const existingReview = await this.model.exists({
      userId,
      productId: productObjectId,
    });
    if (existingReview) {
      throw createError.Conflict("شما قبلاً برای این محصول نظر ثبت کرده‌اید");
    }

    const isVerifiedPurchase = await this._hasPurchased(userId, productId);

    let review;
    try {
      review = await this.model.create({
        userId,
        productId: productObjectId,
        rating,
        comment,
        isVerifiedPurchase,
      });
    } catch (error) {
      // دو درخواست همزمان: ایندکس یکتای (productId, userId)
      if (error.code === 11000) {
        throw createError.Conflict("شما قبلاً برای این محصول نظر ثبت کرده‌اید");
      }
      throw error;
    }

    if (Number(rating) >= 4) {
      this.interaction
        .recordAction(userId, productId, "wishlist")
        .catch((e) => logger.error(e.message));
    }

    return review;
  }

  async getProductReviews(productId, query = {}) {
    const productObjectId = this._toObjectId(productId);
    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      query.limit,
    );

    const baseFilter = { productId: productObjectId, status: "approved" };
    const filter = { ...baseFilter };
    if (isSet(query.rating)) filter.rating = Number(query.rating);
    if (typeof query.verified === "boolean") {
      filter.isVerifiedPurchase = query.verified;
    }

    const sort = resolveSort(query.sort, REVIEW_SORTS, DEFAULT_PRODUCT_SORT);

    const [reviews, filteredTotal, statsRows] = await Promise.all([
      this.model
        .find(filter)
        .populate("userId", "firstName lastName")
        .sort(sort)
        .skip(skip)
        .limit(size),
      this.model.countDocuments(filter),
      this.model.aggregate([
        { $match: baseFilter },
        { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
      ]),
    ]);

    const stats = statsRows[0];

    return {
      reviews,
      avgRating: stats ? Math.round(stats.avg * 10) / 10 : 0,
      totalReviews: stats ? stats.count : 0,
      pagination: formatPaginationData(filteredTotal, currentPage, size),
    };
  }

  // میانگین، تعداد کل و توزیع کامل ۱ تا ۵ (حتی امتیازهای بدون نظر)
  async getProductRatingSummary(productId) {
    const rows = await this.model.aggregate([
      {
        $match: {
          productId: this._toObjectId(productId),
          status: "approved",
        },
      },
      { $group: { _id: "$rating", count: { $sum: 1 } } },
    ]);

    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let total = 0;
    let sum = 0;
    for (const row of rows) {
      if (distribution[row._id] === undefined) continue;
      distribution[row._id] = row.count;
      total += row.count;
      sum += row._id * row.count;
    }

    return {
      average: total ? Math.round((sum / total) * 10) / 10 : 0,
      total,
      distribution,
    };
  }

  async getUserReviews(userId, query = {}) {
    const filter = { userId };
    if (isSet(query.status)) filter.status = query.status;

    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      query.limit,
    );

    const [reviews, total] = await Promise.all([
      this.model
        .find(filter)
        .populate("productId", "title slug images")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(size),
      this.model.countDocuments(filter),
    ]);

    return {
      reviews,
      pagination: formatPaginationData(total, currentPage, size),
    };
  }

  _buildAdminFilter(query = {}) {
    const filter = {};

    if (isSet(query.status)) filter.status = query.status;
    if (isSet(query.productId)) filter.productId = query.productId;
    if (isSet(query.userId)) filter.userId = query.userId;
    if (typeof query.verified === "boolean") {
      filter.isVerifiedPurchase = query.verified;
    }

    if (isSet(query.minRating) || isSet(query.maxRating)) {
      filter.rating = {};
      if (isSet(query.minRating)) filter.rating.$gte = Number(query.minRating);
      if (isSet(query.maxRating)) filter.rating.$lte = Number(query.maxRating);
    }

    if (isSet(query.search)) {
      filter.comment = { $regex: escapeRegex(query.search), $options: "i" };
    }

    const createdAt = mongoDateRange(query.createdFrom, query.createdTo);
    if (createdAt) filter.createdAt = createdAt;

    return filter;
  }

  async getAdminReviews(query = {}) {
    const filter = this._buildAdminFilter(query);
    const sort = resolveSort(query.sort, REVIEW_SORTS, REVIEW_SORTS.newest);
    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      query.limit,
    );

    const [reviews, total] = await Promise.all([
      this.model
        .find(filter)
        .populate("userId", "firstName lastName email phoneNumber")
        .populate("productId", "title slug")
        .sort(sort)
        .skip(skip)
        .limit(size),
      this.model.countDocuments(filter),
    ]);

    return {
      reviews,
      pagination: formatPaginationData(total, currentPage, size),
    };
  }

  async changeReviewStatus(reviewId, status) {
    this._toObjectId(reviewId, "شناسه نظر");
    if (!STATUSES.includes(status)) {
      throw createError.BadRequest("وضعیت نامعتبر است");
    }

    const review = await this.model.findByIdAndUpdate(
      reviewId,
      { status },
      { new: true },
    );
    if (!review) throw createError.NotFound("نظر یافت نشد");
    return review;
  }

  // ادمین هر نظری را و کاربر فقط نظر خودش را حذف می‌کند
  async deleteReview(reviewId, user) {
    this._toObjectId(reviewId, "شناسه نظر");

    const review = await this.model.findById(reviewId).select("_id userId");
    if (!review) throw createError.NotFound("نظر یافت نشد");

    const isOwner = String(review.userId) === String(user._id);
    if (!isOwner && user.role !== "admin") {
      throw createError.Forbidden("اجازه حذف این نظر را ندارید");
    }

    await review.deleteOne();
    return true;
  }

  async resolveBulkDeleteTargets({
    ids = [],
    all = false,
    status,
    productId,
  } = {}) {
    let filter;
    if (all) {
      filter = {};
      if (isSet(status)) filter.status = status;
      if (isSet(productId)) filter.productId = productId;
    } else {
      filter = { _id: { $in: ids } };
    }

    const docs = await this.model.find(filter).select("_id comment").lean();

    if (!all) {
      const found = new Set(docs.map((d) => String(d._id)));
      const missing = ids.filter((id) => !found.has(String(id)));
      if (missing.length > 0) {
        throw createError.NotFound(
          `نظرهای زیر یافت نشدند: ${missing.join("، ")}`,
        );
      }
    }

    if (docs.length === 0) {
      throw createError.NotFound("نظری برای حذف وجود ندارد");
    }

    return {
      ids: docs.map((d) => String(d._id)),
      labels: docs.map((d) => truncate(d.comment, 40)),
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

module.exports = new ReviewService();
