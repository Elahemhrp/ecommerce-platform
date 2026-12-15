const reviewService = require("./review.service");
const autoBind = require("auto-bind");
const ApiResponse = require("../../shared/utils/apiResponse");
const { handleBulkDelete } = require("../../shared/utils/bulkDelete.util");

class ReviewController {
  constructor() {
    this.service = reviewService;
    autoBind(this);
  }

  async create(req, res, next) {
    try {
      const { productId, rating, comment } = req.body;
      const review = await this.service.addReview(
        req.user._id,
        productId,
        rating,
        comment,
      );
      return ApiResponse.created(
        res,
        "نظر شما با موفقیت ثبت شد و پس از تایید مدیریت نمایش داده می‌شود",
        review,
      );
    } catch (error) {
      next(error);
    }
  }

  async getForProduct(req, res, next) {
    try {
      const result = await this.service.getProductReviews(
        req.params.productId,
        req.query,
      );
      return ApiResponse.success(
        res,
        200,
        "نظرات محصول",
        result.reviews,
        result.pagination,
        { avgRating: result.avgRating, totalReviews: result.totalReviews },
      );
    } catch (error) {
      next(error);
    }
  }

  async getRatingSummary(req, res, next) {
    try {
      const summary = await this.service.getProductRatingSummary(
        req.params.productId,
      );
      return ApiResponse.success(res, 200, "خلاصه امتیازات", summary);
    } catch (error) {
      next(error);
    }
  }

  async getMyReviews(req, res, next) {
    try {
      const result = await this.service.getUserReviews(req.user._id, req.query);
      return ApiResponse.success(
        res,
        200,
        "نظرات من",
        result.reviews,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async getAdminList(req, res, next) {
    try {
      const result = await this.service.getAdminReviews(req.query);
      return ApiResponse.success(
        res,
        200,
        "لیست نظرات",
        result.reviews,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req, res, next) {
    try {
      const review = await this.service.changeReviewStatus(
        req.params.id,
        req.body.status,
      );
      return ApiResponse.success(
        res,
        200,
        "وضعیت نظر با موفقیت تغییر کرد",
        review,
      );
    } catch (error) {
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      await this.service.deleteReview(req.params.id, req.user);
      return ApiResponse.noContent(res);
    } catch (error) {
      next(error);
    }
  }

  async bulkRemove(req, res, next) {
    try {
      const { status, productId } = req.query;
      return await handleBulkDelete({
        req,
        res,
        scope: `review:${status || "any"}:${productId || "any"}`,
        noun: "نظر",
        resolve: (target) =>
          this.service.resolveBulkDeleteTargets({
            ...target,
            status,
            productId,
          }),
        execute: (targets) => this.service.bulkDelete(targets),
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ReviewController();
