const { Router } = require("express");
const paymentController = require("./payment.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  verifyPaymentQuerySchema,
  listMyPaymentsQuerySchema,
  adminListPaymentsQuerySchema,
} = require("../../shared/validators/payment.validator");

const router = Router();

router.get(
  "/verify",
  validate(verifyPaymentQuerySchema, "query"),
  paymentController.verifyPayment,
);
router.get(
  "/my-payments",
  verifyToken,
  validate(listMyPaymentsQuerySchema, "query"),
  paymentController.getMyPayments,
);
router.get(
  "/admin/all",
  verifyToken,
  checkRole("admin"),
  validate(adminListPaymentsQuerySchema, "query"),
  paymentController.getAdminPayments,
);

module.exports = router;
