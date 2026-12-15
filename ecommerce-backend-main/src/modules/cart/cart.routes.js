const { Router } = require("express");
const cartController = require("./cart.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  addToCartSchema,
  updateCartItemSchema,
  applyDiscountSchema,
} = require("../../shared/validators/cart.validator");

const router = Router();

router.get("/", verifyToken, cartController.getMyCart);
router.post(
  "/",
  verifyToken,
  validate(addToCartSchema),
  cartController.addItem,
);
router.post(
  "/discount",
  verifyToken,
  validate(applyDiscountSchema),
  cartController.applyDiscount,
);
router.delete("/discount", verifyToken, cartController.removeDiscount);
router.put(
  "/:productId",
  verifyToken,
  validate(updateCartItemSchema),
  cartController.updateItem,
);
router.delete("/:productId", verifyToken, cartController.removeItem);
router.delete("/", verifyToken, cartController.clearMyCart);

module.exports = router;
