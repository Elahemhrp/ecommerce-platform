const jwt = require("jsonwebtoken");
const createError = require("http-errors");
const env = require("../../config/env");
const UserModel = require("../../modules/user/user.model");

const verifyToken = async (req, res, next) => {
  try {
    // هدر Authorization اولویت دارد؛ چون چند فرانت روی localhost یک کوکی مشترک دارند
    // و کوکیِ یکی (مثلاً ادمین) نباید هویت فرانت دیگر (کاربر) را عوض کند.
    const token =
      req.headers.authorization?.split(" ")[1] || req.cookies?.token;

    if (!token) {
      throw createError.Unauthorized("لطفاً وارد حساب کاربری خود شوید");
    }

    const decoded = jwt.verify(token, env.JWT_SECRET);

    const user = await UserModel.findById(decoded.id).select(
      "+passwordChangedAt",
    );
    if (!user) throw createError.Unauthorized("حساب کاربری یافت نشد");
    if (!user.isActive) {
      throw createError.Forbidden("حساب کاربری شما مسدود شده است");
    }

    // توکن‌هایی که قبل از تغییر یا بازیابی رمز صادر شده‌اند معتبر نیستند
    if (
      user.passwordChangedAt &&
      decoded.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)
    ) {
      throw createError.Unauthorized(
        "رمز عبور تغییر کرده است؛ دوباره وارد شوید",
      );
    }

    req.user = user;
    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return next(createError.Unauthorized("توکن نامعتبر یا منقضی شده است"));
    }
    next(error);
  }
};

module.exports = { verifyToken };
