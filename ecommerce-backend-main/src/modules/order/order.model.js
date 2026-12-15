const { DataTypes } = require("sequelize");
const { sequelize } = require("../../config/db.mysql");

// DECIMAL تو MySQL رشته برمی‌گردونه؛ اینجا به عدد تبدیل می‌شه
const money = (field, precision = 12, extra = {}) => ({
  type: DataTypes.DECIMAL(precision, 2),
  ...extra,
  get() {
    const value = this.getDataValue(field);
    return value === null || value === undefined ? value : Number(value);
  },
});

const Order = sequelize.define(
  "Order",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.STRING(24), allowNull: false },
    totalAmount: money("totalAmount", 12, { allowNull: false }),
    discountAmount: money("discountAmount", 12, { defaultValue: 0 }),
    finalAmount: money("finalAmount", 12, { allowNull: false }),
    discountCode: { type: DataTypes.STRING, allowNull: true },
    discountReserved: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    status: {
      type: DataTypes.ENUM(
        "pending",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
      ),
      defaultValue: "pending",
    },
    paymentStatus: {
      type: DataTypes.ENUM("pending", "success", "failed", "refunded"),
      defaultValue: "pending",
    },
    authority: { type: DataTypes.STRING, allowNull: true },
    refId: { type: DataTypes.STRING, allowNull: true },
    paidAt: { type: DataTypes.DATE, allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },

    shippingType: {
      type: DataTypes.ENUM("normal", "express"),
      defaultValue: "normal",
      allowNull: false,
    },
    shippingCost: money("shippingCost", 10, { defaultValue: 0 }),
    estimatedDelivery: { type: DataTypes.STRING, allowNull: true },

    // گیرنده‌ی سفارش (ممکن است با صاحب حساب فرق داشته باشد)
    recipientName: { type: DataTypes.STRING(120), allowNull: true },
    recipientPhone: { type: DataTypes.STRING(15), allowNull: true },
    // توضیحات اختیاری مشتری برای پیک
    deliveryNote: { type: DataTypes.TEXT, allowNull: true },

    deliveryAddress: { type: DataTypes.TEXT, allowNull: true },
    deliveryCity: { type: DataTypes.STRING, allowNull: true },
    deliveryProvince: { type: DataTypes.STRING, allowNull: true },
    deliveryPostalCode: { type: DataTypes.STRING, allowNull: true },
    deliveryLongitude: { type: DataTypes.FLOAT, allowNull: true },
    deliveryLatitude: { type: DataTypes.FLOAT, allowNull: true },
  },
  {
    timestamps: true,
    indexes: [
      { name: "orders_user_created", fields: ["userId", "createdAt"] },
      { name: "orders_status_created", fields: ["status", "createdAt"] },
      { name: "orders_payment_status", fields: ["paymentStatus"] },
      { name: "orders_authority", fields: ["authority"] },
    ],
  },
);

const OrderItem = sequelize.define(
  "OrderItem",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    productId: { type: DataTypes.STRING(24), allowNull: false },
    title: { type: DataTypes.STRING, allowNull: false },
    quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    price: money("price", 12, { allowNull: false }),
  },
  { timestamps: false },
);

Order.hasMany(OrderItem, { as: "items", foreignKey: "orderId" });
OrderItem.belongsTo(Order, { foreignKey: "orderId" });

module.exports = { Order, OrderItem };
