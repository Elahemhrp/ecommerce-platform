const { Router } = require("express");
const recommendationController = require("./recommendation.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");

const router = Router();

router.get(
  "/my-recommendations",
  verifyToken,
  recommendationController.getForUser,
);
router.post(
  "/refresh",
  verifyToken,
  recommendationController.refreshRecommendations,
);

module.exports = router;
