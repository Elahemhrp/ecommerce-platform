const interactionService = require("./interaction.service");
const { recommendationQueue } = require("../../jobs");
const autoBind = require("auto-bind");
const ApiResponse = require("../../shared/utils/apiResponse");
const logger = require("../../shared/utils/logger");

const RECOMMENDATION_DEBOUNCE_MS = 30 * 1000;

class InteractionController {
  constructor() {
    this.service = interactionService;
    autoBind(this);
  }

  _detectDevice(userAgent = "") {
    if (/ipad|tablet|android(?!.*mobile)/i.test(userAgent)) return "tablet";
    if (/mobi|iphone|android/i.test(userAgent)) return "mobile";
    return "desktop";
  }

  // برای هر کاربر فقط یک job در صف می‌ماند و بعد از آخرین تعامل اجرا می‌شود
  _scheduleRecommendationUpdate(userId) {
    recommendationQueue
      .add(
        "update-user-matrix",
        { userId },
        {
          jobId: `rec-${userId}`, // بدون ":"؛ BullMQ آن را رد می‌کند
          delay: RECOMMENDATION_DEBOUNCE_MS,
          removeOnComplete: true,
          removeOnFail: true,
        },
      )
      .catch((err) => logger.error(`Queue error: ${err.message}`));
  }

  async addInteraction(req, res, next) {
    try {
      const userId = req.user._id.toString();
      const { productId, action, timeSpent, sessionId } = req.body;

      const metadata = {
        deviceType: this._detectDevice(req.headers["user-agent"]),
        ...(timeSpent !== undefined && { timeSpent }),
        ...(sessionId && { sessionId }),
      };

      const interaction = await this.service.recordAction(
        userId,
        productId,
        action,
        metadata,
      );

      this._scheduleRecommendationUpdate(userId);

      return ApiResponse.created(res, "تعامل ثبت شد", interaction);
    } catch (error) {
      next(error);
    }
  }

  // تعاملات خود کاربر
  async getMyInteractions(req, res, next) {
    try {
      const interactions = await this.service.getUserInteractions(
        req.user._id,
        req.query.limit,
      );
      return ApiResponse.success(res, 200, "تعاملات من", interactions);
    } catch (error) {
      next(error);
    }
  }

  // لیست علاقه‌مندی‌های فعلی خود کاربر
  async getMyWishlist(req, res, next) {
    try {
      const items = await this.service.getWishlist(
        req.user._id,
        req.query.limit,
      );
      return ApiResponse.success(res, 200, "علاقه‌مندی‌های من", items);
    } catch (error) {
      next(error);
    }
  }

  // حذف یک محصول از علاقه‌مندی‌ها
  async removeFromWishlist(req, res, next) {
    try {
      const userId = req.user._id.toString();
      const removed = await this.service.removeFromWishlist(
        userId,
        req.params.productId,
      );
      this._scheduleRecommendationUpdate(userId);
      return ApiResponse.success(res, 200, "از علاقه‌مندی‌ها حذف شد", {
        removed,
      });
    } catch (error) {
      next(error);
    }
  }

  // فقط ادمین
  async getUserInteractions(req, res, next) {
    try {
      const interactions = await this.service.getUserInteractions(
        req.params.userId,
        req.query.limit,
      );
      return ApiResponse.success(res, 200, "تعاملات کاربر", interactions);
    } catch (error) {
      next(error);
    }
  }

  async getTopProducts(req, res, next) {
    try {
      const products = await this.service.getTopProductsByInteraction(
        req.query.limit,
      );
      return ApiResponse.success(res, 200, "محصولات پرطرفدار", products);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new InteractionController();
