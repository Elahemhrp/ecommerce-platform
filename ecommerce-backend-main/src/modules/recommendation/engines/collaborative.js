const InteractionModel = require("../../interaction/interaction.model");

class CollaborativeFiltering {
  constructor() {
    this.model = InteractionModel;
  }

  async buildUserItemMatrix() {
    // فقط فیلدهای لازم — کمتر مصرف حافظه
    const interactions = await this.model.find({}, "userId productId weight");
    const matrix = {};

    interactions.forEach(({ userId, productId, weight }) => {
      const uId = userId.toString();
      const pId = productId.toString();
      if (!matrix[uId]) matrix[uId] = {};
      matrix[uId][pId] = (matrix[uId][pId] || 0) + weight;
    });

    return matrix;
  }

  calculateSimilarity(userAItems, userBItems) {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (const item in userAItems) {
      if (userBItems[item]) dotProduct += userAItems[item] * userBItems[item];
      normA += Math.pow(userAItems[item], 2);
    }

    for (const item in userBItems) {
      normB += Math.pow(userBItems[item], 2);
    }

    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  async getRecommendationsForUser(targetUserId, limit = 10) {
    const matrix = await this.buildUserItemMatrix();
    const targetUserItems = matrix[targetUserId];

    if (!targetUserItems) return []; // Cold Start

    const similarities = {};
    for (const userId in matrix) {
      if (userId === targetUserId) continue;
      const sim = this.calculateSimilarity(targetUserItems, matrix[userId]);
      if (sim > 0) similarities[userId] = sim;
    }

    const recommendations = {};
    for (const neighborId in similarities) {
      const similarityScore = similarities[neighborId];
      const neighborItems = matrix[neighborId];

      for (const itemId in neighborItems) {
        if (!targetUserItems[itemId]) {
          if (!recommendations[itemId]) recommendations[itemId] = 0;
          recommendations[itemId] += neighborItems[itemId] * similarityScore;
        }
      }
    }

    return Object.keys(recommendations)
      .map((itemId) => ({ productId: itemId, score: recommendations[itemId] }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
}

module.exports = new CollaborativeFiltering();
