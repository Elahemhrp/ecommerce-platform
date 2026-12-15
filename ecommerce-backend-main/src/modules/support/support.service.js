const { Op } = require("sequelize");
const { Ticket, Message } = require("./support.model");
const { Order } = require("../order/order.model");
const UserModel = require("../user/user.model");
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
  sequelizeDateRange,
} = require("../../shared/utils/query.util");

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

const TICKET_SORTS = {
  updated: [["updatedAt", "DESC"]],
  newest: [["createdAt", "DESC"]],
  oldest: [["createdAt", "ASC"]],
  priority: [
    ["priority", "DESC"],
    ["updatedAt", "DESC"],
  ],
};

const escapeLike = (text) => String(text).replace(/[\\%_]/g, "\\$&");

class SupportService {
  constructor() {
    this.ticketModel = Ticket;
    this.messageModel = Message;
  }

  _ownerWhere(ticketId, actorId, isAdmin) {
    return isAdmin
      ? { id: ticketId }
      : { id: ticketId, userId: String(actorId) };
  }

  _buildWhere(query = {}, { userId = null } = {}) {
    const where = {};

    if (userId) where.userId = String(userId);
    else if (isSet(query.userId)) where.userId = String(query.userId);

    if (isSet(query.status)) where.status = query.status;
    if (isSet(query.priority)) where.priority = query.priority;
    if (isSet(query.category)) where.category = query.category;
    if (isSet(query.orderId)) where.orderId = query.orderId;
    if (isSet(query.search)) {
      where.subject = { [Op.like]: `%${escapeLike(query.search)}%` };
    }

    const createdAt = sequelizeDateRange(query.createdFrom, query.createdTo);
    if (createdAt) where.createdAt = createdAt;

    return where;
  }

  // نام و شماره کاربر از MongoDB کنار تیکت (MySQL) می‌آید
  async _attachUsers(tickets) {
    const ids = [
      ...new Set(
        tickets.map((t) => t.userId).filter((id) => OBJECT_ID.test(String(id))),
      ),
    ];
    if (ids.length === 0) return tickets;

    const users = await UserModel.find({ _id: { $in: ids } })
      .select("firstName lastName phoneNumber email")
      .lean();
    const byId = new Map(users.map((u) => [String(u._id), u]));

    return tickets.map((t) => ({
      ...t,
      user: byId.get(String(t.userId)) || null,
    }));
  }

  async _listTickets(query, { userId = null, withUsers = false } = {}) {
    const where = this._buildWhere(query, { userId });
    const order = resolveSort(query.sort, TICKET_SORTS, TICKET_SORTS.updated);
    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      query.limit,
    );

    const { rows, count } = await this.ticketModel.findAndCountAll({
      where,
      order,
      limit: size,
      offset: skip,
    });

    let tickets = rows.map((t) => t.toJSON());
    if (withUsers) tickets = await this._attachUsers(tickets);

    return {
      tickets,
      pagination: formatPaginationData(count, currentPage, size),
    };
  }

  async createTicket(userId, data = {}) {
    const {
      subject,
      text,
      priority = "medium",
      category = "other",
      orderId = null,
    } = data;

    if (orderId) {
      const order = await Order.findOne({
        where: { id: orderId, userId: String(userId) },
        attributes: ["id"],
      });
      if (!order) {
        throw createError.NotFound("سفارش یافت نشد یا متعلق به شما نیست");
      }
    }

    const transaction = await sequelize.transaction();
    try {
      const ticket = await this.ticketModel.create(
        {
          userId: String(userId),
          subject,
          priority,
          category,
          orderId,
          status: "open",
        },
        { transaction },
      );

      await this.messageModel.create(
        {
          ticketId: ticket.id,
          senderId: String(userId),
          senderRole: "user",
          text,
        },
        { transaction },
      );

      await transaction.commit();
      return ticket;
    } catch (error) {
      await transaction.rollback().catch(() => {});
      logger.error(`Create ticket failed: ${error.message}`);
      throw error.status
        ? error
        : createError.InternalServerError("خطا در ثبت تیکت");
    }
  }

  async getUserTickets(userId, query = {}) {
    return await this._listTickets(query, { userId });
  }

  async getAllTickets(query = {}) {
    return await this._listTickets(query, { withUsers: true });
  }

  async getTicketDetails(ticketId, actorId, isAdmin = false) {
    const ticket = await this.ticketModel.findOne({
      where: this._ownerWhere(ticketId, actorId, isAdmin),
      include: [
        {
          model: this.messageModel,
          as: "messages",
          attributes: [
            "id",
            "senderId",
            "senderRole",
            "text",
            "isRead",
            "createdAt",
          ],
        },
      ],
      order: [
        [{ model: this.messageModel, as: "messages" }, "createdAt", "ASC"],
        [{ model: this.messageModel, as: "messages" }, "id", "ASC"],
      ],
    });

    if (!ticket) {
      throw createError.NotFound("تیکت یافت نشد یا متعلق به شما نیست");
    }

    // پیام‌های طرف مقابل خوانده‌شده می‌شن؛ همین پاسخ هنوز وضعیت قبلی isRead را دارد
    await this.messageModel
      .update(
        { isRead: true },
        {
          where: {
            ticketId: ticket.id,
            senderRole: isAdmin ? "user" : "admin",
            isRead: false,
          },
        },
      )
      .catch((error) => logger.error(`Mark read failed: ${error.message}`));

    const plain = ticket.toJSON();
    if (!isAdmin) return plain;

    const [withUser] = await this._attachUsers([plain]);
    return withUser;
  }

  async addMessage(ticketId, actorId, text, senderRole = "user") {
    const isAdmin = senderRole === "admin";
    const transaction = await sequelize.transaction();

    try {
      const ticket = await this.ticketModel.findOne({
        where: this._ownerWhere(ticketId, actorId, isAdmin),
        transaction,
      });
      if (!ticket) throw createError.NotFound("تیکت معتبری یافت نشد");
      if (ticket.status === "closed") {
        throw createError.BadRequest("این تیکت بسته شده است");
      }

      const message = await this.messageModel.create(
        {
          ticketId: ticket.id,
          senderId: String(actorId),
          senderRole,
          text,
        },
        { transaction },
      );

      await ticket.update(
        { status: isAdmin ? "answered" : "pending" },
        { transaction },
      );

      await transaction.commit();
      return message;
    } catch (error) {
      await transaction.rollback().catch(() => {});
      throw error;
    }
  }

  async closeTicket(ticketId, actorId, isAdmin = false) {
    const ticket = await this.ticketModel.findOne({
      where: this._ownerWhere(ticketId, actorId, isAdmin),
    });
    if (!ticket) throw createError.NotFound("تیکت یافت نشد");

    if (ticket.status === "closed") return ticket;

    await ticket.update({ status: "closed", closedAt: new Date() });
    return ticket;
  }
}

module.exports = new SupportService();
