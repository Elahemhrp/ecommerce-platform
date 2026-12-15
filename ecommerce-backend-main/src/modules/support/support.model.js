const { DataTypes } = require("sequelize");
const { sequelize } = require("../../config/db.mysql");

const Ticket = sequelize.define(
  "Ticket",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.STRING(24), allowNull: false },
    subject: { type: DataTypes.STRING, allowNull: false },
    category: {
      type: DataTypes.ENUM("payment", "order", "product", "technical", "other"),
      defaultValue: "other",
    },
    status: {
      type: DataTypes.ENUM("open", "pending", "answered", "closed"),
      defaultValue: "open",
    },
    priority: {
      type: DataTypes.ENUM("low", "medium", "high", "critical"),
      defaultValue: "medium",
    },
    orderId: { type: DataTypes.INTEGER, allowNull: true }, // اگه تیکت مربوط به سفارش خاصیه
    closedAt: { type: DataTypes.DATE, allowNull: true }, // زمان بسته شدن تیکت
  },
  { timestamps: true },
);

const Message = sequelize.define(
  "Message",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    senderId: { type: DataTypes.STRING(24), allowNull: false },
    senderRole: { type: DataTypes.ENUM("user", "admin"), defaultValue: "user" },
    text: { type: DataTypes.TEXT, allowNull: false },
    isRead: { type: DataTypes.BOOLEAN, defaultValue: false }, // کاربر/ادمین خونده یا نه
    attachment: { type: DataTypes.STRING, allowNull: true }, // آدرس فایل پیوست
  },
  { timestamps: true },
);

Ticket.hasMany(Message, { as: "messages", foreignKey: "ticketId" });
Message.belongsTo(Ticket, { foreignKey: "ticketId" });

module.exports = { Ticket, Message };
