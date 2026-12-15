const InteractionModel = require("../../interaction/interaction.model");
const ProductModel = require("../../product/product.model");
const { Types } = require("mongoose");

class ContentBasedFiltering {
  constructor() {
    this.interactionModel = InteractionModel;
    this.productModel = ProductModel;
  }

  async getRecommendationsForUser(targetUserId, limit = 10) {
    const userInteractions = await this.interactionModel
      .find({ userId: new Types.ObjectId(targetUserId), weight: { $gt: 0 } })
      .sort({ weight: -1 })
      .limit(20)
      .select("productId weight");

    if (!userInteractions.length) return [];

    const interactedProductIds = userInteractions.map((i) => i.productId);

    const interactedProducts = await this.productModel
      .find({ _id: { $in: interactedProductIds } })
      .select("categoryId tags _id"); // tags هم اضافه شد

    // امتیازدهی به دسته‌بندی‌ها و tag ها بر اساس وزن تعاملات
    const categoryScores = {};
    const tagScores = {};

    interactedProducts.forEach((product) => {
      const interaction = userInteractions.find(
        (i) => i.productId.toString() === product._id.toString(),
      );
      const weight = interaction ? interaction.weight : 1;
      const catId = product.categoryId.toString();

      categoryScores[catId] = (categoryScores[catId] || 0) + weight;

      // امتیازدهی به tag ها
      (product.tags || []).forEach((tag) => {
        tagScores[tag] = (tagScores[tag] || 0) + weight;
      });
    });

    const targetCategories = Object.keys(categoryScores);
    const targetTags = Object.keys(tagScores);

    const potentialProducts = await this.productModel
      .find({
        $or: [
          { categoryId: { $in: targetCategories } },
          { tags: { $in: targetTags } },
        ],
        _id: { $nin: interactedProductIds },
        stock: { $gt: 0 },
      })
      .select("_id categoryId tags")
      .populate("categoryId", "title slug");

    // امتیازدهی ترکیبی: category + tags
    const recommendations = potentialProducts.map((product) => {
      const catScore =
        categoryScores[
          product.categoryId._id?.toString() || product.categoryId.toString()
        ] || 0;
      const tagScore = (product.tags || []).reduce(
        (sum, tag) => sum + (tagScores[tag] || 0),
        0,
      );
      return {
        productId: product._id.toString(),
        score: catScore + tagScore * 0.5, // وزن tag ها نصف category
      };
    });

    return recommendations.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

module.exports = new ContentBasedFiltering();
