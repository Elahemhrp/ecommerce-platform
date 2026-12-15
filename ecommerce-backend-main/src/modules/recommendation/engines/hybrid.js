const collaborativeEngine = require("./collaborative");
const contentBasedEngine = require("./content-based");
const ProductModel = require("../../product/product.model");

class HybridRecommender {
  constructor() {
    this.collabEngine = collaborativeEngine;
    this.contentEngine = contentBasedEngine;
    this.productModel = ProductModel;
    this.weights = {
      collaborative: 0.6,
      contentBased: 0.4,
    };
  }

  async getRecommendations(userId, limit = 10) {
    const [collabResults, contentResults] = await Promise.all([
      this.collabEngine
        .getRecommendationsForUser(userId, limit * 2)
        .catch(() => []),
      this.contentEngine
        .getRecommendationsForUser(userId, limit * 2)
        .catch(() => []),
    ]);

    // اگه هر دو خالی بودن — Cold Start
    if (!collabResults.length && !contentResults.length) return [];

    const mergedScores = {};

    collabResults.forEach((item) => {
      mergedScores[item.productId] =
        (mergedScores[item.productId] || 0) +
        item.score * this.weights.collaborative;
    });

    contentResults.forEach((item) => {
      mergedScores[item.productId] =
        (mergedScores[item.productId] || 0) +
        item.score * this.weights.contentBased;
    });

    const sortedIds = Object.keys(mergedScores)
      .map((id) => ({ productId: id, score: mergedScores[id] }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => item.productId);

    if (!sortedIds.length) return [];

    const products = await this.productModel
      .find({ _id: { $in: sortedIds }, stock: { $gt: 0 } }) // فقط موجود
      .populate("categoryId", "title slug");

    // حفظ ترتیب امتیازها
    return products.sort(
      (a, b) => mergedScores[b._id.toString()] - mergedScores[a._id.toString()],
    );
  }

  // تنظیم وزن موتورها — اگه داده collaborative کم بود، وزنش رو کم کن
  adjustWeights(hasCollabData) {
    if (!hasCollabData) {
      this.weights = { collaborative: 0.2, contentBased: 0.8 };
    } else {
      this.weights = { collaborative: 0.6, contentBased: 0.4 };
    }
  }
}

module.exports = new HybridRecommender();
