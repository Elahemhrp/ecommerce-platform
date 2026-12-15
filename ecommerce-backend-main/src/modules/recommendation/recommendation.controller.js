const recommendationService = require("./recommendation.service");
const autoBind = require("auto-bind");
const ApiResponse = require("../../shared/utils/apiResponse");

class RecommendationController {
  constructor() {
    this.service = recommendationService;
    autoBind(this);
  }

  _message({ products, isColdStart }) {
    if (products.length === 0) return "محصولی برای پیشنهاد وجود ندارد";
    return isColdStart ? "پرفروش‌ترین محصولات" : "پیشنهادات شما";
  }

  async getForUser(req, res, next) {
    try {
      const result = await this.service.getForUser(req.user._id.toString());

      return ApiResponse.success(
        res,
        200,
        this._message(result),
        result.products,
        null,
        { count: result.products.length, isColdStart: result.isColdStart },
      );
    } catch (error) {
      next(error);
    }
  }

  async refreshRecommendations(req, res, next) {
    try {
      const result = await this.service.refresh(req.user._id.toString());

      return ApiResponse.success(
        res,
        200,
        "پیشنهادات آپدیت شد",
        result.products,
        null,
        { count: result.products.length, isColdStart: result.isColdStart },
      );
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new RecommendationController();
