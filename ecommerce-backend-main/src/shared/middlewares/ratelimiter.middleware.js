const rateLimit = require("express-rate-limit");
const env = require("../../config/env");

const isProduction = env.NODE_ENV === "production";

const createLimiter = (minutes, limit, message) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message:
        message ||
        `تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً ${minutes} دقیقه دیگر دوباره تلاش کنید.`,
    },
  });

const globalLimiter = createLimiter(15, isProduction ? 300 : 3000);

const authLimiter = createLimiter(
  15,
  isProduction ? 20 : 200,
  "تعداد تلاش‌های شما برای ورود یا ثبت‌نام زیاد بود. لطفاً ۱۵ دقیقه دیگر تلاش کنید.",
);

const otpSendLimiter = createLimiter(
  15,
  isProduction ? 10 : 100,
  "تعداد درخواست کد تایید زیاد بود. چند دقیقه دیگر دوباره تلاش کنید.",
);

const destructiveLimiter = createLimiter(
  15,
  isProduction ? 10 : 100,
  "تعداد درخواست‌های حذف گروهی بیش از حد مجاز است. لطفاً چند دقیقه دیگر تلاش کنید.",
);

module.exports = {
  globalLimiter,
  authLimiter,
  otpSendLimiter,
  destructiveLimiter,
};
