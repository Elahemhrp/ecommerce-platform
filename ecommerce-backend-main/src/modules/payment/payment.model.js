const { DataTypes } = require("sequelize");
const { sequelize } = require("../../config/db.mysql");
const { Order } = require("../order/order.model");

const Payment = sequelize.define(
  "Payment",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.STRING(24), allowNull: false }, // برای گزارش‌گیری سریع‌تر
    amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    authority: { type: DataTypes.STRING, allowNull: true },
    refId: { type: DataTypes.STRING, allowNull: true },
    status: {
      type: DataTypes.ENUM("pending", "success", "failed", "refunded"),
      defaultValue: "pending",
    },
    gateway: {
      type: DataTypes.ENUM("zarinpal", "idpay", "nextpay"),
      defaultValue: "zarinpal",
    },
    paidAt: { type: DataTypes.DATE, allowNull: true }, // زمان پرداخت موفق
    errorMessage: { type: DataTypes.STRING, allowNull: true }, // دلیل خطا در صورت شکست
  },
  { timestamps: true },
);

Order.hasMany(Payment, { as: "payments", foreignKey: "orderId" });
Payment.belongsTo(Order, { foreignKey: "orderId" });

module.exports = Payment;
