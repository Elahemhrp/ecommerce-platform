const InteractionModel = require("./interaction.model");
const createError = require("http-errors");
const { Types } = require("mongoose");

const DEDUPE_WINDOW_MS = 10 * 60 * 1000; // ۱۰ دقیقه
const DEDUPE_ACTIONS = ["view", "click"];
const MAX_LIMIT = 100;

class InteractionService {
  constructor() {
    this.model = InteractionModel;
  }

  _toObjectId(id, label = "شناسه") {
    // isValid رشته‌های ۱۲ کاراکتری دلخواه را هم قبول می‌کند، پس regex
    if (!/^[0-9a-fA-F]{24}$/.test(String(id))) {
      throw createError.BadRequest(`${label} نامعتبر است`);
    }
    return new Types.ObjectId(String(id));
  }

  _normalizeLimit(limit, fallback) {
    const n = parseInt(limit, 10);
    if (!Number.isFinite(n) || n < 1) return fallback;
    return Math.min(n, MAX_LIMIT);
  }

  async recordAction(userId, productId, action, metadata = {}) {
    const uId = this._toObjectId(userId, "شناسه کاربر");
    const pId = this._toObjectId(productId, "شناسه محصول");

    // جلوگیری از شمارش تکراری view/click (مثلاً با رفرش صفحه)
    if (DEDUPE_ACTIONS.includes(action)) {
      const since = new Date(Date.now() - DEDUPE_WINDOW_MS);
      const recent = await this.model.findOne({
        userId: uId,
        productId: pId,
        action,
        createdAt: { $gte: since },
      });
      if (recent) return recent;
    }

    // علاقه‌مندی یک «حالت» است نه رویداد تکراری: اگر محصول از قبل در لیست کاربر باشد، رکورد دوم ساخته نمی‌شود
    if (action === "wishlist") {
      const existing = await this.model.findOne({
        userId: uId,
        productId: pId,
        action,
      });
      if (existing) return existing;
    }

    return await this.model.create({
      userId: uId,
      productId: pId,
      action,
      metadata,
    });
  }

  // لیست علاقه‌مندی‌های فعلی کاربر: هر محصول فقط یک بار، جدیدترین‌ها اول.
  // خروجی هم‌شکل با /me است تا فرانت بتواند همان نوع داده را نمایش دهد.
  async getWishlist(userId, limit) {
    const uId = this._toObjectId(userId, "شناسه کاربر");
    return await this.model.aggregate([
      { $match: { userId: uId, action: "wishlist" } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$productId",
          interactionId: { $first: "$_id" },
          createdAt: { $first: "$createdAt" },
          metadata: { $first: "$metadata" },
        },
      },
      { $sort: { createdAt: -1 } },
      { $limit: this._normalizeLimit(limit, MAX_LIMIT) },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" }, // محصول حذف‌شده از لیست کنار می‌رود
      {
        $project: {
          _id: "$interactionId",
          action: { $literal: "wishlist" },
          createdAt: 1,
          metadata: 1,
          productId: {
            _id: "$product._id",
            title: "$product.title",
            slug: "$product.slug",
            price: "$product.price",
            images: "$product.images",
            stock: "$product.stock",
          },
        },
      },
    ]);
  }

  // حذف از علاقه‌مندی‌ها: همه‌ی رکوردهای wishlist این کاربر برای این محصول پاک می‌شود
  // (idempotent: اگر محصول در لیست نبود، removed برابر 0 است)
  async removeFromWishlist(userId, productId) {
    const result = await this.model.deleteMany({
      userId: this._toObjectId(userId, "شناسه کاربر"),
      productId: this._toObjectId(productId, "شناسه محصول"),
      action: "wishlist",
    });
    return result.deletedCount || 0;
  }

  async getUserInteractions(userId, limit) {
    return await this.model
      .find({ userId: this._toObjectId(userId, "شناسه کاربر") })
      .sort({ createdAt: -1 })
      .limit(this._normalizeLimit(limit, 50))
      .populate("productId", "title slug price images");
  }

  async getProductInteractions(productId, limit) {
    return await this.model
      .find({ productId: this._toObjectId(productId, "شناسه محصول") })
      .sort({ createdAt: -1 })
      .limit(this._normalizeLimit(limit, 100));
  }

  async getUserProductScore(userId, productId) {
    const result = await this.model.aggregate([
      {
        $match: {
          userId: this._toObjectId(userId, "شناسه کاربر"),
          productId: this._toObjectId(productId, "شناسه محصول"),
        },
      },
      { $group: { _id: null, totalScore: { $sum: "$weight" } } },
    ]);
    return result[0]?.totalScore || 0;
  }

  async getTopProductsByInteraction(limit) {
    const topProducts = await this.model.aggregate([
      {
        $group: {
          _id: "$productId",
          totalScore: { $sum: "$weight" },
          interactionCount: { $sum: 1 },
        },
      },
      { $sort: { totalScore: -1 } },
      { $limit: this._normalizeLimit(limit, 10) },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "productDetails",
        },
      },
      { $unwind: "$productDetails" },
    ]);

    return topProducts.map((item) => ({
      productId: item._id,
      score: item.totalScore,
      interactionCount: item.interactionCount,
      details: item.productDetails,
    }));
  }
}

module.exports = new InteractionService();
