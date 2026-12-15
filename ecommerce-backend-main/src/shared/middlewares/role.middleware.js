const createError = require("http-errors");

/**
 * بررسی سطح دسترسی کاربر
 * @param  {...String} allowedRoles - نقش‌های مجاز (مثلاً 'admin', 'manager')
 */
const checkRole = (...allowedRoles) => {
  return (req, res, next) => {
    // میان‌افزار verifyToken قبلاً req.user را مقداردهی کرده است
    if (!req.user || !req.user.role) {
      return next(
        createError.Unauthorized(
          "اطلاعات کاربری یافت نشد. لطفاً دوباره وارد شوید.",
        ),
      );
    }

    // بررسی اینکه آیا نقش کاربر در لیست نقش‌های مجاز این مسیر قرار دارد یا خیر
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        createError.Forbidden(
          "شما سطح دسترسی لازم برای انجام این عملیات را ندارید.",
        ),
      );
    }

    next();
  };
};

module.exports = { checkRole };
