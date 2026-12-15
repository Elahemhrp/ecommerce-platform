const orderService = require("./order.service");
const paymentService = require("../payment/payment.service");
const cartService = require("../cart/cart.service");
const userService = require("../user/user.service");
const autoBind = require("auto-bind");
const createError = require("http-errors");
const ApiResponse = require("../../shared/utils/apiResponse");

class OrderController {
  constructor() {
    this.orderService = orderService;
    this.paymentService = paymentService;
    this.cartService = cartService;
    autoBind(this);
  }

  // آدرس از body، وگرنه از لوکیشن ذخیره‌شده در پروفایل.
  // اگر آدرس در body آمده باشد هیچ فیلدی از لوکیشن پروفایل با آن قاطی نمی‌شود؛
  // وگرنه مختصات آدرس قبلی روی آدرس جدید (مثلا آدرس ذخیره‌شده‌ی دیگر) می‌نشست.
  _buildDeliveryInfo(user, body) {
    const loc = user.location || {};
    const coords = loc.coordinates || [];
    const num = (v) => (v === undefined || v === "" ? undefined : Number(v));
    const ownAddress = Boolean(body.address);

    const firstName = body.firstName || user.firstName;
    const lastName = body.lastName || user.lastName;

    return {
      recipientName: [firstName, lastName].filter(Boolean).join(" ") || undefined,
      recipientPhone: body.recipientPhone || user.phoneNumber,
      note: body.note || undefined,
      address: ownAddress ? body.address : loc.address || user.address,
      city: ownAddress ? body.city : body.city || loc.city,
      province: ownAddress ? body.province : body.province || loc.province,
      postalCode: ownAddress
        ? body.postalCode
        : body.postalCode || loc.postalCode,
      longitude: ownAddress ? num(body.longitude) : (num(body.longitude) ?? coords[0]),
      latitude: ownAddress ? num(body.latitude) : (num(body.latitude) ?? coords[1]),
    };
  }

  async checkout(req, res, next) {
    try {
      const userId = req.user._id.toString();
      const body = req.body || {};
      const { shippingType = "normal" } = body;

      const cart = await this.cartService.getCart(userId);
      if (!cart.items || cart.items.length === 0) {
        throw createError.BadRequest("سبد خرید شما خالی است");
      }

      const deliveryInfo = this._buildDeliveryInfo(req.user, body);
      if (!deliveryInfo.address) {
        throw createError.BadRequest("آدرس تحویل مشخص نیست");
      }

      // نام و نام خانوادگی تا قبل از پرداخت اختیاری است
      const firstName = body.firstName || req.user.firstName;
      const lastName = body.lastName || req.user.lastName;
      if (!firstName || !lastName) {
        throw createError.BadRequest(
          "برای ثبت سفارش، نام و نام خانوادگی لازم است",
        );
      }
      // فقط وقتی پروفایل نام ندارد ذخیره می‌شود؛ نام گیرنده‌ی آدرس‌های دیگر
      // (مثلا سفارش برای مادر) نباید نام حساب کاربر را عوض کند. نام گیرنده روی خود سفارش ثبت می‌شود.
      if (!req.user.firstName || !req.user.lastName) {
        await userService.updateProfile(userId, { firstName, lastName });
      }

      const order = await this.orderService.createCheckout(
        userId,
        cart,
        shippingType,
        deliveryInfo,
      );

      const paymentUrl = await this.paymentService.createPayment(
        order.id,
        userId,
        Number(order.finalAmount),
        `پرداخت سفارش شماره ${order.id}`,
      );

      return ApiResponse.success(
        res,
        200,
        "فاکتور صادر شد، در حال انتقال به درگاه...",
        {
          orderId: order.id,
          finalAmount: Number(order.finalAmount),
          shippingCost: Number(order.shippingCost),
          estimatedDelivery: order.estimatedDelivery,
          paymentUrl,
        },
      );
    } catch (error) {
      next(error);
    }
  }

  async getMyOrders(req, res, next) {
    try {
      const result = await this.orderService.listOrders(req.query, {
        userId: req.user._id,
      });
      return ApiResponse.success(
        res,
        200,
        "سفارشات من",
        result.orders,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async getMyOrder(req, res, next) {
    try {
      const order = await this.orderService.getOrderById(req.params.id, {
        userId: req.user._id,
      });
      return ApiResponse.success(res, 200, "جزئیات سفارش", order);
    } catch (error) {
      next(error);
    }
  }

  async cancelMyOrder(req, res, next) {
    try {
      const order = await this.orderService.cancelMyOrder(
        req.params.id,
        req.user._id,
      );
      return ApiResponse.success(res, 200, "سفارش لغو شد", order);
    } catch (error) {
      next(error);
    }
  }

  async getAdminOrders(req, res, next) {
    try {
      const result = await this.orderService.listOrders(req.query, {
        withUsers: true,
      });
      return ApiResponse.success(
        res,
        200,
        "لیست سفارش‌ها",
        result.orders,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async getAdminOrder(req, res, next) {
    try {
      const order = await this.orderService.getOrderById(req.params.id, {
        admin: true,
      });
      return ApiResponse.success(res, 200, "جزئیات سفارش", order);
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req, res, next) {
    try {
      const order = await this.orderService.updateStatus(
        req.params.id,
        req.body.status,
      );
      return ApiResponse.success(res, 200, "وضعیت سفارش تغییر کرد", order);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new OrderController();
