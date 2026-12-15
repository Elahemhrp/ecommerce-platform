const hybridRecommender = require("./engines/hybrid");
const ProductModel = require("../product/product.model");
const { redisClient } = require("../../config/redis");
const logger = require("../../shared/utils/logger");
const createError = require("http-errors");

const LIMIT = 10;
const CACHE_TTL = 24 * 60 * 60; // ۲۴ ساعت
const CACHE_TIMEOUT_MS = 1500;
const REFRESH_COOLDOWN_MS = 60 * 1000;

class RecommendationService {
  constructor() {
    this.hybridEngine = hybridRecommender;
    this.productModel = ProductModel;
    this.lastRefresh = new Map(); // userId -> زمان آخرین refresh
  }

  // کلید v2: ساختار کش عوض شده و کش‌های قدیمی (آرایه) نباید خوانده شن
  _key(userId) {
    return `rec:v2:${userId}`;
  }

  _withTimeout(promise) {
    return Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Redis timeout")), CACHE_TIMEOUT_MS),
      ),
    ]);
  }

  async _readCache(userId) {
    try {
      const cached = await this._withTimeout(
        redisClient.get(this._key(userId)),
      );
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      logger.warn(`Recommendation cache read failed: ${error.message}`);
      return null;
    }
  }

  async _writeCache(userId, payload) {
    try {
      await this._withTimeout(
        redisClient.set(
          this._key(userId),
          JSON.stringify(payload),
          "EX",
          CACHE_TTL,
        ),
      );
    } catch (error) {
      logger.warn(`Recommendation cache write failed: ${error.message}`);
    }
  }

  // خروجی: { products, isColdStart }
  async generateRecommendations(userId) {
    let products = await this.hybridEngine.getRecommendations(userId, LIMIT);
    let isColdStart = false;

    // Cold Start: پرفروش‌ترین‌های موجود
    if (!products || products.length === 0) {
      isColdStart = true;
      products = await this.productModel
        .find({ stock: { $gt: 0 } })
        .sort({ purchaseCount: -1, createdAt: -1 })
        .limit(LIMIT)
        .populate("categoryId", "title slug");
    }

    const payload = { isColdStart, products };
    await this._writeCache(userId, payload);
    return payload;
  }

  async getForUser(userId) {
    const cached = await this._readCache(userId);
    if (cached) return cached;
    return await this.generateRecommendations(userId);
  }

  // محاسبه مجدد دستی با cooldown (cooldown داخل حافظه همین پروسه است)
  async refresh(userId) {
    const now = Date.now();
    const wait =
      REFRESH_COOLDOWN_MS - (now - (this.lastRefresh.get(userId) || 0));
    if (wait > 0) {
      throw createError.TooManyRequests(
        `لطفاً ${Math.ceil(wait / 1000)} ثانیه دیگر دوباره تلاش کنید`,
      );
    }

    this.lastRefresh.set(userId, now);
    if (this.lastRefresh.size > 1000) {
      for (const [id, time] of this.lastRefresh) {
        if (now - time > REFRESH_COOLDOWN_MS) this.lastRefresh.delete(id);
      }
    }

    return await this.generateRecommendations(userId);
  }

  async invalidateCache(userId) {
    try {
      await this._withTimeout(redisClient.del(this._key(userId)));
    } catch (error) {
      logger.warn(`Recommendation cache delete failed: ${error.message}`);
    }
  }
}

module.exports = new RecommendationService();
