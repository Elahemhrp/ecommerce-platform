const { Router } = require("express");
const userController = require("./user.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  locationSchema,
  addressBookSchema,
} = require("../../shared/validators/location.validator");
const {
  updateProfileSchema,
  changePasswordSchema,
  adminListUsersQuerySchema,
} = require("../../shared/validators/user.validator");

const router = Router();

router.get("/profile", verifyToken, userController.getMyProfile);
router.patch(
  "/profile",
  verifyToken,
  validate(updateProfileSchema),
  userController.updateMyProfile,
);
router.patch(
  "/location",
  verifyToken,
  validate(locationSchema),
  userController.updateMyLocation,
);
router.get("/addresses", verifyToken, userController.getMyAddresses);
router.put(
  "/addresses",
  verifyToken,
  validate(addressBookSchema),
  userController.replaceMyAddresses,
);
router.patch(
  "/change-password",
  verifyToken,
  validate(changePasswordSchema),
  userController.changePassword,
);

router.get(
  "/admin/all",
  verifyToken,
  checkRole("admin"),
  validate(adminListUsersQuerySchema, "query"),
  userController.getAllUsers,
);
router.patch(
  "/admin/:id/toggle-status",
  verifyToken,
  checkRole("admin"),
  userController.toggleUserStatus,
);

module.exports = router;
