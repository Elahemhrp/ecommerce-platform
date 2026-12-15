const { Router } = require("express");
const reviewController = require("./review.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  destructiveLimiter,
} = require("../../shared/middlewares/ratelimiter.middleware");
const {
  createReviewSchema,
  updateReviewStatusSchema,
  productReviewsQuerySchema,
  myReviewsQuerySchema,
  adminListReviewsQuerySchema,
  bulkDeleteReviewsQuerySchema,
} = require("../../shared/validators/review.validator");

const router = Router();

router.get(
  "/product/:productId",
  validate(productReviewsQuerySchema, "query"),
  reviewController.getForProduct,
);
router.get("/product/:productId/summary", reviewController.getRatingSummary);
router.get(
  "/my-reviews",
  verifyToken,
  validate(myReviewsQuerySchema, "query"),
  reviewController.getMyReviews,
);
router.get(
  "/admin/all",
  verifyToken,
  checkRole("admin"),
  validate(adminListReviewsQuerySchema, "query"),
  reviewController.getAdminList,
);

router.post(
  "/",
  verifyToken,
  validate(createReviewSchema),
  reviewController.create,
);
router.patch(
  "/:id/status",
  verifyToken,
  checkRole("admin"),
  validate(updateReviewStatusSchema),
  reviewController.updateStatus,
);
router.delete(
  "/bulk",
  verifyToken,
  checkRole("admin"),
  destructiveLimiter,
  validate(bulkDeleteReviewsQuerySchema, "query"),
  reviewController.bulkRemove,
);
router.delete("/:id", verifyToken, reviewController.remove);

module.exports = router;
