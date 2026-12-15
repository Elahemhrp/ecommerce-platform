const { Router } = require("express");
const optionController = require("./option.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  destructiveLimiter,
} = require("../../shared/middlewares/ratelimiter.middleware");
const {
  createOptionSchema,
  bulkCreateOptionsSchema,
  updateOptionSchema,
  categoryOptionsQuerySchema,
  listOptionsQuerySchema,
  bulkDeleteOptionsQuerySchema,
} = require("../../shared/validators/option.validator");

const router = Router();

router.get(
  "/category/:categoryId",
  validate(categoryOptionsQuerySchema, "query"),
  optionController.getCategoryOptions,
);

router.post(
  "/",
  verifyToken,
  checkRole("admin"),
  validate(createOptionSchema),
  optionController.createOption,
);
router.post(
  "/bulk",
  verifyToken,
  checkRole("admin"),
  validate(bulkCreateOptionsSchema),
  optionController.createBulkOptions,
);
router.get(
  "/",
  verifyToken,
  checkRole("admin"),
  validate(listOptionsQuerySchema, "query"),
  optionController.getAllOptions,
);
router.delete(
  "/bulk",
  verifyToken,
  checkRole("admin"),
  destructiveLimiter,
  validate(bulkDeleteOptionsQuerySchema, "query"),
  optionController.bulkRemove,
);
router.get(
  "/:id",
  verifyToken,
  checkRole("admin"),
  optionController.getOptionById,
);
router.put(
  "/:id",
  verifyToken,
  checkRole("admin"),
  validate(updateOptionSchema),
  optionController.updateOption,
);
router.delete(
  "/:id",
  verifyToken,
  checkRole("admin"),
  optionController.deleteOption,
);

module.exports = router;
