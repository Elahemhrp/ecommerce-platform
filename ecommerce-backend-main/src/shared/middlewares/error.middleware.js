const env = require("../../config/env");
const logger = require("../utils/logger");

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  let statusCode = err.status || err.statusCode || 500;
  let message = err.message || "خطای داخلی سرور";
  let errors = null;

  // مدیریت خطای ساختار نامعتبر JSON (Malformed JSON)
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
    message =
      "ساختار JSON ارسال شده نامعتبر است. لطفاً داده‌های خود را بررسی کنید.";
  }
  // Mongoose
  else if (err.name === "ValidationError") {
    statusCode = 400;
    message = "داده‌های ورودی نامعتبر است";
    errors = Object.values(err.errors).map((val) => val.message);
  } else if (err.code === 11000) {
    statusCode = 409;
    message = "این رکورد قبلاً در سیستم ثبت شده است (تکراری)";
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "فرمت آیدی ارسال شده نامعتبر است";
  }

  // Sequelize
  if (err.name === "SequelizeUniqueConstraintError") {
    statusCode = 409;
    message = "این داده از قبل در دیتابیس مالی وجود دارد";
  } else if (err.name === "SequelizeValidationError") {
    statusCode = 400;
    message = "خطای اعتبارسنجی در دیتابیس مالی";
    errors = err.errors.map((e) => e.message);
  }

  // JWT
  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "توکن احراز هویت نامعتبر است";
  } else if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "توکن شما منقضی شده است، لطفاً دوباره وارد شوید";
  }

  // ثبت خطای کامل در لاگ سرور (برای مانیتورینگ شما)
  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} — ${err.message}`, {
      stack: err.stack,
    });
  } else {
    logger.warn(`${req.method} ${req.originalUrl} — ${message}`);
  }

  // خروجی تمیز و استاندارد به کلاینت (بدون نمایش stack)
  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && { errors }),
  });
};

const notFoundHandler = (req, res, next) => {
  logger.warn(`404 — مسیر یافت نشد: ${req.originalUrl}`);
  res.status(404).json({
    success: false,
    message: `مسیر مورد نظر (${req.originalUrl}) در سرور یافت نشد`,
  });
};

module.exports = { errorHandler, notFoundHandler };
