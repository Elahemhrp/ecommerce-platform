const { Router } = require("express");
const discountController = require("./discount.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  destructiveLimiter,
} = require("../../shared/middlewares/ratelimiter.middleware");
const {
  createDiscountSchema,
  validateDiscountSchema,
  listDiscountsQuerySchema,
  bulkDeleteDiscountsQuerySchema,
} = require("../../shared/validators/discount.validator");

const router = Router();

router.post(
  "/validate",
  verifyToken,
  validate(validateDiscountSchema),
  discountController.validate,
);

router.get(
  "/",
  verifyToken,
  checkRole("admin"),
  validate(listDiscountsQuerySchema, "query"),
  discountController.getAll,
);
router.post(
  "/",
  verifyToken,
  checkRole("admin"),
  validate(createDiscountSchema),
  discountController.create,
);
router.delete(
  "/bulk",
  verifyToken,
  checkRole("admin"),
  destructiveLimiter,
  validate(bulkDeleteDiscountsQuerySchema, "query"),
  discountController.bulkRemove,
);
router.patch(
  "/:id/toggle",
  verifyToken,
  checkRole("admin"),
  discountController.toggle,
);
router.delete(
  "/:id",
  verifyToken,
  checkRole("admin"),
  discountController.remove,
);

module.exports = router;
