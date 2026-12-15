const paymentService = require("./payment.service");
const cartService = require("../cart/cart.service");
const autoBind = require("auto-bind");
const createError = require("http-errors");
const ApiResponse = require("../../shared/utils/apiResponse");

class PaymentController {
  constructor() {
    this.service = paymentService;
    autoBind(this);
  }

  async verifyPayment(req, res, next) {
    try {
      const { Authority: authority, Status: status } = req.query;

      if (status !== "OK") {
        await this.service.cancelPayment(authority);
        throw createError.BadRequest("پرداخت توسط کاربر لغو شد یا ناموفق بود");
      }

      const result = await this.service.verifyPayment(authority);
      if (!result.success) {
        throw createError.BadRequest("تایید نهایی پرداخت از سمت بانک رد شد");
      }

      await cartService.clearCart(result.userId);

      return ApiResponse.success(res, 200, "پرداخت با موفقیت انجام شد", {
        orderId: result.orderId,
        refId: result.refId,
      });
    } catch (error) {
      next(error);
    }
  }

  async getMyPayments(req, res, next) {
    try {
      const result = await this.service.listPayments(req.query, {
        userId: req.user._id,
      });
      return ApiResponse.success(
        res,
        200,
        "تاریخچه پرداخت‌ها",
        result.payments,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async getAdminPayments(req, res, next) {
    try {
      const result = await this.service.listPayments(req.query, {
        withUsers: true,
      });
      return ApiResponse.success(
        res,
        200,
        "لیست پرداخت‌ها",
        result.payments,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PaymentController();
