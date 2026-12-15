const { Router } = require("express");
const orderController = require("./order.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  checkoutSchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
  listMyOrdersQuerySchema,
  adminListOrdersQuerySchema,
} = require("../../shared/validators/order.validator");

const router = Router();

router.post(
  "/checkout",
  verifyToken,
  validate(checkoutSchema),
  orderController.checkout,
);

router.get(
  "/my-orders",
  verifyToken,
  validate(listMyOrdersQuerySchema, "query"),
  orderController.getMyOrders,
);
router.get(
  "/my-orders/:id",
  verifyToken,
  validate(orderIdParamSchema, "params"),
  orderController.getMyOrder,
);
router.patch(
  "/my-orders/:id/cancel",
  verifyToken,
  validate(orderIdParamSchema, "params"),
  orderController.cancelMyOrder,
);

router.get(
  "/admin/all",
  verifyToken,
  checkRole("admin"),
  validate(adminListOrdersQuerySchema, "query"),
  orderController.getAdminOrders,
);
router.get(
  "/admin/:id",
  verifyToken,
  checkRole("admin"),
  validate(orderIdParamSchema, "params"),
  orderController.getAdminOrder,
);
router.patch(
  "/admin/:id/status",
  verifyToken,
  checkRole("admin"),
  validate(orderIdParamSchema, "params"),
  validate(updateOrderStatusSchema),
  orderController.updateStatus,
);

module.exports = router;
