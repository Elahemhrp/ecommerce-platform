const axios = require("axios");
const { Op } = require("sequelize");
const PaymentModel = require("./payment.model");
const { Order, OrderItem } = require("../order/order.model");
const orderService = require("../order/order.service");
const interactionService = require("../interaction/interaction.service");
const ProductModel = require("../product/product.model");
const logger = require("../../shared/utils/logger");
const env = require("../../config/env");
const createError = require("http-errors");
const {
  getPaginationParams,
  formatPaginationData,
} = require("../../shared/utils/pagination");
const {
  isSet,
  resolveSort,
  sequelizeRange,
  sequelizeDateRange,
} = require("../../shared/utils/query.util");
const { attachUsers } = require("../../shared/utils/attachUsers.util");

const PAYMENT_SORTS = {
  newest: [["createdAt", "DESC"]],
  oldest: [["createdAt", "ASC"]],
  amount_desc: [
    ["amount", "DESC"],
    ["createdAt", "DESC"],
  ],
  amount_asc: [
    ["amount", "ASC"],
    ["createdAt", "DESC"],
  ],
};

const escapeLike = (text) => String(text).replace(/[\\%_]/g, "\\$&");

class PaymentService {
  constructor() {
    this.model = PaymentModel;
    this.requestUrl = "https://sandbox.zarinpal.com/pg/v4/payment/request.json";
    this.verifyUrl = "https://sandbox.zarinpal.com/pg/v4/payment/verify.json";
    this.startPayUrl = "https://sandbox.zarinpal.com/pg/StartPay/";
    this.timeout = 15000;
  }

  _toRial(amountToman) {
    return Math.round(Number(amountToman) * 10);
  }

  async createPayment(orderId, userId, amount, description) {
    let authority;

    try {
      const response = await axios.post(
        this.requestUrl,
        {
          merchant_id: env.PAYMENT_MERCHANT_ID,
          amount: this._toRial(amount),
          description,
          callback_url: env.PAYMENT_CALLBACK_URL,
        },
        { timeout: this.timeout },
      );

      if (response.data?.data?.code !== 100) {
        throw createError.BadGateway("خطا در دریافت لینک پرداخت از بانک");
      }
      authority = response.data.data.authority;
    } catch (error) {
      logger.error(
        `Payment request failed (order ${orderId}): ${error.message}`,
      );
      await orderService
        .cancelUnpaidOrder(orderId)
        .catch((e) => logger.error(e.message));
      if (error.status) throw error;
      throw createError.BadGateway("ارتباط با درگاه پرداخت برقرار نشد");
    }

    await this.model.create({
      orderId,
      userId: userId.toString(),
      amount,
      authority,
      status: "pending",
    });
    await Order.update({ authority }, { where: { id: orderId } });

    return `${this.startPayUrl}${authority}`;
  }

  async verifyPayment(authority) {
    const payment = await this.model.findOne({ where: { authority } });
    if (!payment) throw createError.NotFound("تراکنش یافت نشد");

    const base = {
      userId: payment.userId,
      orderId: payment.orderId,
      refId: payment.refId,
    };

    if (payment.status === "success") return { ...base, success: true };
    if (payment.status === "failed") return { ...base, success: false };

    let body;
    try {
      const response = await axios.post(
        this.verifyUrl,
        {
          merchant_id: env.PAYMENT_MERCHANT_ID,
          amount: this._toRial(payment.amount),
          authority,
        },
        { timeout: this.timeout },
      );
      body = response.data;
    } catch (error) {
      body = error.response?.data;
      if (!body) {
        logger.error(
          `Payment verify unreachable (${authority}): ${error.message}`,
        );
        throw createError.BadGateway(
          "تایید پرداخت با درگاه ممکن نشد، دوباره تلاش کنید",
        );
      }
    }

    const code = body?.data?.code ?? body?.errors?.code;
    if (code === undefined) {
      logger.error(`Payment verify unexpected response (${authority})`);
      throw createError.BadGateway("پاسخ نامعتبر از درگاه پرداخت");
    }

    if (code === 100 || code === 101) {
      const refId = String(body.data.ref_id);
      const paidAt = new Date();
      const [claimed] = await this.model.update(
        { status: "success", refId, paidAt },
        { where: { authority, status: "pending" } },
      );

      if (claimed === 0) {
        const fresh = await this.model.findOne({ where: { authority } });
        return {
          ...base,
          refId: fresh.refId,
          success: fresh.status === "success",
        };
      }

      await this._onPaymentSuccess(payment, refId, paidAt);
      return { ...base, refId, success: true };
    }

    await this.model.update(
      { status: "failed", errorMessage: `کد خطای درگاه: ${code}` },
      { where: { authority, status: "pending" } },
    );
    await orderService
      .cancelUnpaidOrder(payment.orderId)
      .catch((e) => logger.error(e.message));

    return { ...base, success: false };
  }

  async cancelPayment(authority) {
    const payment = await this.model.findOne({ where: { authority } });
    if (!payment) throw createError.NotFound("تراکنش یافت نشد");

    if (payment.status === "pending") {
      await this.model.update(
        { status: "failed", errorMessage: "لغو توسط کاربر" },
        { where: { authority, status: "pending" } },
      );
      await orderService.cancelUnpaidOrder(payment.orderId);
    }
    return payment;
  }

  // ظرفیت کد تخفیف موقع checkout رزرو شده، پس اینجا دوباره شمرده نمی‌شود
  async _onPaymentSuccess(payment, refId, paidAt) {
    try {
      await Order.update(
        { paymentStatus: "success", status: "processing", refId, paidAt },
        { where: { id: payment.orderId } },
      );

      const order = await Order.findOne({
        where: { id: payment.orderId },
        include: [{ model: OrderItem, as: "items" }],
      });
      if (!order) return;

      for (const item of order.items) {
        interactionService
          .recordAction(order.userId, item.productId, "purchase")
          .catch((e) => logger.error(e.message));

        ProductModel.updateOne(
          { _id: item.productId },
          { $inc: { purchaseCount: item.quantity } },
        ).catch((e) => logger.error(e.message));
      }
    } catch (error) {
      logger.error(
        `Post-payment actions failed (order ${payment.orderId}): ${error.message}`,
      );
    }
  }

  _buildWhere(query = {}, { userId = null } = {}) {
    const where = {};

    if (userId) where.userId = String(userId);
    else if (isSet(query.userId)) where.userId = String(query.userId);

    if (isSet(query.status)) where.status = query.status;
    if (isSet(query.gateway)) where.gateway = query.gateway;
    if (isSet(query.orderId)) where.orderId = query.orderId;

    const amount = sequelizeRange(query.minAmount, query.maxAmount);
    if (amount) where.amount = amount;

    const createdAt = sequelizeDateRange(query.createdFrom, query.createdTo);
    if (createdAt) where.createdAt = createdAt;

    if (isSet(query.search)) {
      const like = {
        [Op.like]: `%${escapeLike(String(query.search).trim())}%`,
      };
      where[Op.or] = [{ authority: like }, { refId: like }];
    }

    return where;
  }

  async listPayments(query = {}, { userId = null, withUsers = false } = {}) {
    const where = this._buildWhere(query, { userId });
    const order = resolveSort(query.sort, PAYMENT_SORTS, PAYMENT_SORTS.newest);
    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      query.limit,
    );

    const { rows, count } = await this.model.findAndCountAll({
      where,
      include: [
        {
          model: Order,
          attributes: ["id", "status", "paymentStatus", "finalAmount"],
          required: false,
        },
      ],
      order,
      limit: size,
      offset: skip,
    });

    let payments = rows.map((p) => ({
      ...p.toJSON(),
      amount: Number(p.amount),
    }));
    if (withUsers) payments = await attachUsers(payments);

    return {
      payments,
      pagination: formatPaginationData(count, currentPage, size),
    };
  }
}

module.exports = new PaymentService();
