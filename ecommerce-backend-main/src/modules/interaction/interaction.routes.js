const { Router } = require("express");
const interactionController = require("./interaction.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  addInteractionSchema,
} = require("../../shared/validators/interaction.validator");

const router = Router();

router.post(
  "/",
  verifyToken,
  validate(addInteractionSchema),
  interactionController.addInteraction,
);
router.get("/top-products", interactionController.getTopProducts);
router.get("/me", verifyToken, interactionController.getMyInteractions);
router.get("/wishlist", verifyToken, interactionController.getMyWishlist);
router.delete(
  "/wishlist/:productId",
  verifyToken,
  interactionController.removeFromWishlist,
);
router.get(
  "/admin/user/:userId",
  verifyToken,
  checkRole("admin"),
  interactionController.getUserInteractions,
);

module.exports = router;
