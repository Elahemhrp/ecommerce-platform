const { Op } = require("sequelize");
const { Order, OrderItem } = require("./order.model");
const Payment = require("../payment/payment.model");
const ProductModel = require("../product/product.model");
const discountService = require("../discount/discount.service");
const { sequelize } = require("../../config/db.mysql");
const createError = require("http-errors");
const logger = require("../../shared/utils/logger");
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

const SHIPPING_CONFIG = {
  normal: { cost: 35000, estimatedDelivery: "۳ تا ۵ روز کاری" },
  express: { cost: 75000, estimatedDelivery: "۱ تا ۲ روز کاری" },
};

const EXPIRY_MINUTES = 30;
const EXPIRY_BATCH = 100;

const ORDER_TRANSITIONS = {
  pending: ["cancelled"],
  processing: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const ORDER_SORTS = {
  newest: [["createdAt", "DESC"]],
  oldest: [["createdAt", "ASC"]],
  amount_desc: [
    ["finalAmount", "DESC"],
    ["createdAt", "DESC"],
  ],
  amount_asc: [
    ["finalAmount", "ASC"],
    ["createdAt", "DESC"],
  ],
};

const USER_PAYMENT_ATTRIBUTES = [
  "id",
  "amount",
  "status",
  "gateway",
  "refId",
  "paidAt",
  "createdAt",
];

const escapeLike = (text) => String(text).replace(/[\\%_]/g, "\\$&");

class OrderService {
  constructor() {
    this.model = Order;
    this.itemModel = OrderItem;
  }

  getShippingInfo(shippingType) {
    const config = SHIPPING_CONFIG[shippingType];
    if (!config) throw createError.BadRequest("نوع ارسال نامعتبر است");
    return config;
  }

  async releaseStock(items) {
    await Promise.all(
      items.map(({ productId, quantity }) =>
        ProductModel.findByIdAndUpdate(productId, {
          $inc: { stock: quantity },
        }).catch((error) => logger.error(error.message)),
      ),
    );
  }

  async createCheckout(
    userId,
    cart,
    shippingType = "normal",
    deliveryInfo = {},
  ) {
    const shippingInfo = this.getShippingInfo(shippingType);
    const reservedStock = [];
    let discountReserved = false;
    let discountCode = null;
    const transaction = await sequelize.transaction();

    try {
      let totalAmount = 0;
      const orderItemsData = [];

      for (const item of cart.items) {
        const quantity = Number(item.quantity);

        const product = await ProductModel.findOneAndUpdate(
          { _id: item.productId, stock: { $gte: quantity } },
          { $inc: { stock: -quantity } },
          { new: true },
        );

        if (!product) {
          const existing = await ProductModel.findById(item.productId).select(
            "title",
          );
          if (!existing) {
            throw createError.NotFound(
              `محصول با آیدی ${item.productId} یافت نشد`,
            );
          }
          throw createError.BadRequest(
            `موجودی محصول "${existing.title}" کافی نیست`,
          );
        }

        reservedStock.push({ productId: item.productId, quantity });
        totalAmount += product.price * quantity;

        orderItemsData.push({
          productId: product._id.toString(),
          title: product.title,
          quantity,
          price: product.price,
        });
      }

      let discountAmount = 0;
      if (cart.discount && cart.discount.code) {
        const result = await discountService.validateDiscount(
          cart.discount.code,
          userId,
          totalAmount,
        );
        await discountService.reserveUsage(result.discount.code);
        discountReserved = true;
        discountCode = result.discount.code;
        discountAmount = result.discountAmount;
      }

      const finalAmount =
        Math.max(0, totalAmount - discountAmount) + shippingInfo.cost;

      const order = await this.model.create(
        {
          userId: userId.toString(),
          totalAmount,
          discountAmount,
          discountCode,
          discountReserved,
          finalAmount,
          status: "pending",
          paymentStatus: "pending",
          shippingType,
          shippingCost: shippingInfo.cost,
          estimatedDelivery: shippingInfo.estimatedDelivery,
          recipientName: deliveryInfo.recipientName,
          recipientPhone: deliveryInfo.recipientPhone,
          deliveryNote: deliveryInfo.note,
          deliveryAddress: deliveryInfo.address,
          deliveryCity: deliveryInfo.city,
          deliveryProvince: deliveryInfo.province,
          deliveryPostalCode: deliveryInfo.postalCode,
          deliveryLongitude: deliveryInfo.longitude,
          deliveryLatitude: deliveryInfo.latitude,
        },
        { transaction },
      );

      await this.itemModel.bulkCreate(
        orderItemsData.map((item) => ({ ...item, orderId: order.id })),
        { transaction },
      );

      await transaction.commit();
      return order;
    } catch (error) {
      await transaction.rollback().catch(() => {});
      await this.releaseStock(reservedStock);
      if (discountReserved && discountCode) {
        await discountService
          .releaseUsage(discountCode)
          .catch((e) => logger.error(e.message));
      }
      throw error;
    }
  }

  // لغو سفارش پرداخت‌نشده: موجودی، ظرفیت تخفیف و پرداخت‌های pending آزاد می‌شن
  async cancelUnpaidOrder(orderId) {
    const order = await this.model.findOne({
      where: { id: orderId },
      include: [{ model: this.itemModel, as: "items" }],
    });
    if (!order) throw createError.NotFound("سفارش یافت نشد");

    if (order.paymentStatus === "success" || order.status === "cancelled") {
      return order;
    }

    const paid = await Payment.findOne({
      where: { orderId, status: "success" },
      attributes: ["id"],
    });
    if (paid) return order;

    // فقط یک درخواست می‌تواند سفارش را از pending به cancelled ببرد
    const [claimed] = await this.model.update(
      { status: "cancelled", paymentStatus: "failed" },
      { where: { id: orderId, status: "pending", paymentStatus: "pending" } },
    );
    if (claimed === 0) return order;

    await this.releaseStock(
      order.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      })),
    );

    if (order.discountReserved && order.discountCode) {
      await discountService
        .releaseUsage(order.discountCode)
        .catch((e) => logger.error(e.message));
      await this.model.update(
        { discountReserved: false },
        { where: { id: orderId } },
      );
    }

    await Payment.update(
      { status: "failed", errorMessage: "سفارش لغو شد" },
      { where: { orderId, status: "pending" } },
    );

    await order.reload();
    return order;
  }

  async cancelExpiredOrders(minutes = EXPIRY_MINUTES) {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);

    const orders = await this.model.findAll({
      where: {
        status: "pending",
        paymentStatus: "pending",
        createdAt: { [Op.lt]: cutoff },
      },
      attributes: ["id"],
      order: [["createdAt", "ASC"]],
      limit: EXPIRY_BATCH,
    });

    let cancelled = 0;
    for (const { id } of orders) {
      try {
        await this.cancelUnpaidOrder(id);
        cancelled += 1;
      } catch (error) {
        logger.error(`Cancel expired order ${id} failed: ${error.message}`);
      }
    }
    return { cancelled };
  }

  async cancelMyOrder(orderId, userId) {
    const order = await this.model.findOne({
      where: { id: orderId, userId: String(userId) },
      attributes: ["id", "status", "paymentStatus"],
    });
    if (!order) throw createError.NotFound("سفارش یافت نشد");

    if (order.status !== "pending" || order.paymentStatus !== "pending") {
      throw createError.Conflict("فقط سفارش پرداخت‌نشده قابل لغو است");
    }

    const cancelled = await this.cancelUnpaidOrder(orderId);
    if (cancelled.status !== "cancelled") {
      throw createError.Conflict("سفارش قابل لغو نیست");
    }
    return cancelled;
  }

  _buildWhere(query = {}, { userId = null } = {}) {
    const where = {};

    if (userId) where.userId = String(userId);
    else if (isSet(query.userId)) where.userId = String(query.userId);

    if (isSet(query.status)) where.status = query.status;
    if (isSet(query.paymentStatus)) where.paymentStatus = query.paymentStatus;
    if (isSet(query.shippingType)) where.shippingType = query.shippingType;

    if (isSet(query.discountCode)) {
      where.discountCode = String(query.discountCode).trim().toUpperCase();
    } else if (typeof query.hasDiscount === "boolean") {
      where.discountCode = query.hasDiscount ? { [Op.ne]: null } : null;
    }

    const amount = sequelizeRange(query.minAmount, query.maxAmount);
    if (amount) where.finalAmount = amount;

    const createdAt = sequelizeDateRange(query.createdFrom, query.createdTo);
    if (createdAt) where.createdAt = createdAt;

    const paidAt = sequelizeDateRange(query.paidFrom, query.paidTo);
    if (paidAt) where.paidAt = paidAt;

    if (isSet(query.search)) {
      const text = String(query.search).trim();
      const like = { [Op.like]: `%${escapeLike(text)}%` };
      const conditions = [
        { refId: like },
        { authority: like },
        { discountCode: like },
      ];
      if (/^\d+$/.test(text)) conditions.push({ id: Number(text) });
      where[Op.or] = conditions;
    }

    return where;
  }

  async listOrders(query = {}, { userId = null, withUsers = false } = {}) {
    const where = this._buildWhere(query, { userId });
    const order = resolveSort(query.sort, ORDER_SORTS, ORDER_SORTS.newest);
    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      query.limit,
    );

    const { rows, count } = await this.model.findAndCountAll({
      where,
      include: [{ model: this.itemModel, as: "items" }],
      order,
      limit: size,
      offset: skip,
      distinct: true,
    });

    let orders = rows.map((o) => o.toJSON());
    if (withUsers) orders = await attachUsers(orders);

    return {
      orders,
      pagination: formatPaginationData(count, currentPage, size),
    };
  }

  async getOrderById(orderId, { userId = null, admin = false } = {}) {
    const where = { id: orderId };
    if (userId) where.userId = String(userId);

    const order = await this.model.findOne({
      where,
      include: [
        { model: this.itemModel, as: "items" },
        {
          model: Payment,
          as: "payments",
          required: false,
          ...(admin ? {} : { attributes: USER_PAYMENT_ATTRIBUTES }),
        },
      ],
      order: [[{ model: Payment, as: "payments" }, "createdAt", "DESC"]],
    });
    if (!order) throw createError.NotFound("سفارش یافت نشد");

    const plain = order.toJSON();
    plain.payments = (plain.payments || []).map((p) => ({
      ...p,
      amount: Number(p.amount),
    }));

    return admin ? (await attachUsers([plain]))[0] : plain;
  }

  async updateStatus(orderId, status) {
    const order = await this.model.findOne({ where: { id: orderId } });
    if (!order) throw createError.NotFound("سفارش یافت نشد");

    if (order.status === status) {
      return this.getOrderById(orderId, { admin: true });
    }

    const allowed = ORDER_TRANSITIONS[order.status] || [];
    if (!allowed.includes(status)) {
      throw createError.Conflict(
        `تغییر وضعیت از «${order.status}» به «${status}» مجاز نیست` +
          (allowed.length > 0
            ? ` (مجاز: ${allowed.join("، ")})`
            : " (وضعیت نهایی است)"),
      );
    }

    if (status === "cancelled") {
      const cancelled = await this.cancelUnpaidOrder(orderId);
      if (cancelled.status !== "cancelled") {
        throw createError.Conflict("سفارش قابل لغو نیست");
      }
    } else {
      const [updated] = await this.model.update(
        { status },
        { where: { id: orderId, status: order.status } },
      );
      if (updated === 0) {
        throw createError.Conflict("وضعیت سفارش هم‌زمان تغییر کرده است");
      }
    }

    return this.getOrderById(orderId, { admin: true });
  }
}

module.exports = new OrderService();
