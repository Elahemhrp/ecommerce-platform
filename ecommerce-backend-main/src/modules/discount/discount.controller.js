const discountService = require("./discount.service");
const cartService = require("../cart/cart.service");
const autoBind = require("auto-bind");
const createError = require("http-errors");
const ApiResponse = require("../../shared/utils/apiResponse");
const { handleBulkDelete } = require("../../shared/utils/bulkDelete.util");

class DiscountController {
  constructor() {
    this.service = discountService;
    autoBind(this);
  }

  // پیش‌نمایش تخفیف روی سبد واقعی کاربر (اعمال نمی‌شود)
  async validate(req, res, next) {
    try {
      const userId = req.user._id;
      const cart = await cartService.getCart(userId);
      if (!cart.items || cart.items.length === 0) {
        throw createError.BadRequest("سبد خرید خالی است");
      }

      const result = await this.service.validateDiscount(
        req.body.code,
        userId,
        cart.totalAmount,
      );

      return ApiResponse.success(res, 200, "کد تخفیف معتبر است", {
        discountAmount: result.discountAmount,
        finalAmount: result.finalAmount,
        discount: {
          code: result.discount.code,
          type: result.discount.type,
          value: result.discount.value,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const discount = await this.service.createDiscount(req.body);
      return ApiResponse.created(res, "کد تخفیف ایجاد شد", discount);
    } catch (error) {
      next(error);
    }
  }

  async getAll(req, res, next) {
    try {
      const result = await this.service.getAllDiscounts(req.query);
      return ApiResponse.success(
        res,
        200,
        "لیست کدهای تخفیف",
        result.discounts,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async toggle(req, res, next) {
    try {
      const discount = await this.service.toggleDiscount(req.params.id);
      return ApiResponse.success(
        res,
        200,
        `کد تخفیف ${discount.isActive ? "فعال" : "غیرفعال"} شد`,
        discount,
      );
    } catch (error) {
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      await this.service.deleteDiscount(req.params.id);
      return ApiResponse.noContent(res);
    } catch (error) {
      next(error);
    }
  }

  async bulkRemove(req, res, next) {
    try {
      const { expired } = req.query;
      return await handleBulkDelete({
        req,
        res,
        scope:
          typeof expired === "boolean"
            ? `discount:expired:${expired}`
            : "discount",
        noun: "کد تخفیف",
        resolve: (target) =>
          this.service.resolveBulkDeleteTargets({ ...target, expired }),
        execute: (targets) => this.service.bulkDelete(targets),
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new DiscountController();
