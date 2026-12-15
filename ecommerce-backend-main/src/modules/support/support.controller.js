const supportService = require("./support.service");
const autoBind = require("auto-bind");
const ApiResponse = require("../../shared/utils/apiResponse");

class SupportController {
  constructor() {
    this.service = supportService;
    autoBind(this);
  }

  async createNewTicket(req, res, next) {
    try {
      const ticket = await this.service.createTicket(req.user._id, req.body);
      return ApiResponse.created(res, "تیکت شما با موفقیت ثبت شد", ticket);
    } catch (error) {
      next(error);
    }
  }

  async getMyTickets(req, res, next) {
    try {
      const result = await this.service.getUserTickets(req.user._id, req.query);
      return ApiResponse.success(
        res,
        200,
        "تیکت‌های من",
        result.tickets,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async getSingleTicket(req, res, next) {
    try {
      const ticket = await this.service.getTicketDetails(
        req.params.id,
        req.user._id,
      );
      return ApiResponse.success(res, 200, "جزئیات تیکت", ticket);
    } catch (error) {
      next(error);
    }
  }

  async replyToTicket(req, res, next) {
    try {
      const message = await this.service.addMessage(
        req.params.id,
        req.user._id,
        req.body.text,
        "user",
      );
      return ApiResponse.created(res, "پیام شما ثبت شد", message);
    } catch (error) {
      next(error);
    }
  }

  async closeTicket(req, res, next) {
    try {
      await this.service.closeTicket(req.params.id, req.user._id);
      return ApiResponse.success(res, 200, "تیکت با موفقیت بسته شد");
    } catch (error) {
      next(error);
    }
  }

  async getAllTickets(req, res, next) {
    try {
      const result = await this.service.getAllTickets(req.query);
      return ApiResponse.success(
        res,
        200,
        "لیست تیکت‌ها",
        result.tickets,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async getAdminTicket(req, res, next) {
    try {
      const ticket = await this.service.getTicketDetails(
        req.params.id,
        req.user._id,
        true,
      );
      return ApiResponse.success(res, 200, "جزئیات تیکت", ticket);
    } catch (error) {
      next(error);
    }
  }

  async adminReply(req, res, next) {
    try {
      const message = await this.service.addMessage(
        req.params.id,
        req.user._id,
        req.body.text,
        "admin",
      );
      return ApiResponse.created(res, "پاسخ ادمین ثبت شد", message);
    } catch (error) {
      next(error);
    }
  }

  async adminCloseTicket(req, res, next) {
    try {
      await this.service.closeTicket(req.params.id, req.user._id, true);
      return ApiResponse.success(res, 200, "تیکت توسط ادمین بسته شد");
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new SupportController();
