const { Router } = require("express");
const categoryController = require("./category.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  destructiveLimiter,
} = require("../../shared/middlewares/ratelimiter.middleware");
const {
  createCategorySchema,
  updateCategorySchema,
  bulkCreateCategoriesSchema,
  listCategoriesQuerySchema,
  adminListCategoriesQuerySchema,
} = require("../../shared/validators/category.validator");
const {
  bulkDeleteQuerySchema,
} = require("../../shared/validators/common.validator");

const router = Router();

router.get(
  "/",
  validate(listCategoriesQuerySchema, "query"),
  categoryController.getAll,
);
router.get(
  "/admin/all",
  verifyToken,
  checkRole("admin"),
  validate(adminListCategoriesQuerySchema, "query"),
  categoryController.getAdminList,
);
router.get("/slug/:slug", categoryController.getBySlug);
router.get("/:id/children", categoryController.getChildren);
router.get("/:id", categoryController.getOne);

router.post(
  "/bulk",
  verifyToken,
  checkRole("admin"),
  validate(bulkCreateCategoriesSchema),
  categoryController.createBulkCategories,
);
router.post(
  "/",
  verifyToken,
  checkRole("admin"),
  validate(createCategorySchema),
  categoryController.create,
);
router.put(
  "/:id",
  verifyToken,
  checkRole("admin"),
  validate(updateCategorySchema),
  categoryController.update,
);
router.delete(
  "/bulk",
  verifyToken,
  checkRole("admin"),
  destructiveLimiter,
  validate(bulkDeleteQuerySchema, "query"),
  categoryController.bulkRemove,
);
router.delete(
  "/:id",
  verifyToken,
  checkRole("admin"),
  categoryController.remove,
);

module.exports = router;
