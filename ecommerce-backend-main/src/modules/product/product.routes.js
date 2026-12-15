const { Router } = require("express");
const productController = require("./product.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  destructiveLimiter,
} = require("../../shared/middlewares/ratelimiter.middleware");
const {
  createProductSchema,
  updateProductSchema,
  bulkCreateProductsSchema,
} = require("../../shared/validators/product.validator");
const {
  listProductsQuerySchema,
  productFiltersQuerySchema,
  bulkDeleteProductsQuerySchema,
} = require("../../shared/validators/product.query.validator");

const router = Router();

router.get(
  "/",
  validate(listProductsQuerySchema, "query"),
  productController.getAll,
);
router.get(
  "/filters",
  validate(productFiltersQuerySchema, "query"),
  productController.getFilters,
);
router.get("/slug/:slug", productController.getBySlug);
router.get("/:id", productController.getOne);

router.post(
  "/bulk",
  verifyToken,
  checkRole("admin"),
  validate(bulkCreateProductsSchema),
  productController.createBulkProducts,
);
router.post(
  "/",
  verifyToken,
  checkRole("admin"),
  validate(createProductSchema),
  productController.create,
);
router.put(
  "/:id",
  verifyToken,
  checkRole("admin"),
  validate(updateProductSchema),
  productController.update,
);
router.delete(
  "/bulk",
  verifyToken,
  checkRole("admin"),
  destructiveLimiter,
  validate(bulkDeleteProductsQuerySchema, "query"),
  productController.bulkRemove,
);
router.delete(
  "/:id",
  verifyToken,
  checkRole("admin"),
  productController.delete,
);

module.exports = router;
