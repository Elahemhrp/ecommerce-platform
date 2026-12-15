const { Router } = require("express");
const supportController = require("./support.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  createTicketSchema,
  replyTicketSchema,
  ticketIdParamSchema,
  listMyTicketsQuerySchema,
  adminListTicketsQuerySchema,
} = require("../../shared/validators/support.validator");

const router = Router();

router.post(
  "/",
  verifyToken,
  validate(createTicketSchema),
  supportController.createNewTicket,
);
router.get(
  "/",
  verifyToken,
  validate(listMyTicketsQuerySchema, "query"),
  supportController.getMyTickets,
);

router.get(
  "/admin/all",
  verifyToken,
  checkRole("admin"),
  validate(adminListTicketsQuerySchema, "query"),
  supportController.getAllTickets,
);
router.get(
  "/admin/:id",
  verifyToken,
  checkRole("admin"),
  validate(ticketIdParamSchema, "params"),
  supportController.getAdminTicket,
);
router.post(
  "/admin/:id/reply",
  verifyToken,
  checkRole("admin"),
  validate(ticketIdParamSchema, "params"),
  validate(replyTicketSchema),
  supportController.adminReply,
);
router.patch(
  "/admin/:id/close",
  verifyToken,
  checkRole("admin"),
  validate(ticketIdParamSchema, "params"),
  supportController.adminCloseTicket,
);

router.get(
  "/:id",
  verifyToken,
  validate(ticketIdParamSchema, "params"),
  supportController.getSingleTicket,
);
router.post(
  "/:id/messages",
  verifyToken,
  validate(ticketIdParamSchema, "params"),
  validate(replyTicketSchema),
  supportController.replyToTicket,
);
router.patch(
  "/:id/close",
  verifyToken,
  validate(ticketIdParamSchema, "params"),
  supportController.closeTicket,
);

module.exports = router;
