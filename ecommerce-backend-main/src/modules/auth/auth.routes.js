const { Router } = require("express");
const authController = require("./auth.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const validate = require("../../shared/middlewares/validate.middleware");
const {
  authLimiter,
  otpSendLimiter,
} = require("../../shared/middlewares/ratelimiter.middleware");
const {
  registerSchema,
  loginSchema,
  phoneSchema,
  otpSchema,
  resetPasswordSchema,
} = require("../../shared/validators/user.validator");

const router = Router();

router.post(
  "/register",
  authLimiter,
  validate(registerSchema),
  authController.register,
);
router.post("/login", authLimiter, validate(loginSchema), authController.login);

router.post(
  "/send-otp",
  otpSendLimiter,
  validate(phoneSchema),
  authController.sendOtp,
);
router.post(
  "/verify-otp",
  authLimiter,
  validate(otpSchema),
  authController.verifyOtp,
);

router.post(
  "/forgot-password",
  otpSendLimiter,
  validate(phoneSchema),
  authController.forgotPassword,
);
router.post(
  "/reset-password",
  authLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword,
);

router.post("/logout", authController.logout);
router.get("/me", verifyToken, authController.getMe);

module.exports = router;
