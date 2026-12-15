const bcrypt = require("bcryptjs");
const createError = require("http-errors");
const UserModel = require("../user/user.model");
const otpService = require("./otp.service");
const { signToken } = require("../../shared/utils/token.util");

const PHONE_PATTERN = /^09\d{9}$/;
const GENERIC_LOGIN_ERROR = "اطلاعات ورود اشتباه است";
const FORGOT_MESSAGE =
  "اگر این شماره ثبت‌نام کرده باشد، کد بازیابی برایش پیامک می‌شود";

// برای یکسان بودن زمان پاسخ وقتی کاربری وجود ندارد
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", 10);

class AuthService {
  constructor() {
    this.model = UserModel;
  }

  #duplicateError(error) {
    if (error.code !== 11000) return error;
    const field = Object.keys(error.keyPattern || {})[0];
    return createError.Conflict(
      field === "email"
        ? "این ایمیل قبلاً ثبت شده است"
        : "این شماره موبایل قبلاً ثبت شده است",
    );
  }

  async #touchLastLogin(user) {
    user.lastLogin = new Date();
    await this.model.updateOne(
      { _id: user._id },
      { $set: { lastLogin: user.lastLogin } },
    );
  }

  async sendLoginOtp(phoneNumber) {
    return await otpService.send(phoneNumber, "auth");
  }

  async register({ phoneNumber, otp, password, email, firstName, lastName }) {
    if (email) {
      const emailTaken = await this.model.exists({ email });
      if (emailTaken) throw createError.Conflict("این ایمیل قبلاً ثبت شده است");
    }

    await otpService.verify(phoneNumber, otp, "auth");

    const phoneTaken = await this.model.exists({ phoneNumber });
    if (phoneTaken) {
      throw createError.Conflict(
        "این شماره موبایل قبلاً ثبت‌نام کرده است؛ وارد شوید یا رمز عبور را بازیابی کنید",
      );
    }

    let user;
    try {
      user = await this.model.create({
        phoneNumber,
        password,
        lastLogin: new Date(),
        ...(email && { email }),
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
      });
    } catch (error) {
      throw this.#duplicateError(error);
    }

    return { user: user.toJSON(), token: signToken(user._id) };
  }

  async login(identifier, password) {
    const query = PHONE_PATTERN.test(identifier)
      ? { phoneNumber: identifier }
      : { email: identifier };

    const user = await this.model.findOne(query).select("+password");

    if (!user || !user.password) {
      await bcrypt.compare(String(password), DUMMY_HASH);
      throw createError.Unauthorized(GENERIC_LOGIN_ERROR);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) throw createError.Unauthorized(GENERIC_LOGIN_ERROR);

    if (!user.isActive) {
      throw createError.Forbidden("حساب کاربری شما مسدود شده است");
    }

    await this.#touchLastLogin(user);
    return { user: user.toJSON(), token: signToken(user._id) };
  }

  // اگر شماره ثبت‌نام نکرده باشد، همان لحظه حساب ساخته می‌شود
  async loginWithOtp(phoneNumber, otp) {
    await otpService.verify(phoneNumber, otp, "auth");

    let user = await this.model.findOne({ phoneNumber }).select("+password");
    let isNewUser = false;

    if (!user) {
      try {
        user = await this.model.create({ phoneNumber, lastLogin: new Date() });
        isNewUser = true;
      } catch (error) {
        if (error.code !== 11000) throw error;
        user = await this.model.findOne({ phoneNumber }).select("+password");
      }
      if (!user) {
        throw createError.InternalServerError("ساخت حساب کاربری انجام نشد");
      }
    }

    if (!user.isActive) {
      throw createError.Forbidden("حساب کاربری شما مسدود شده است");
    }

    if (!isNewUser) await this.#touchLastLogin(user);

    return { user: user.toJSON(), token: signToken(user._id), isNewUser };
  }

  async forgotPassword(phoneNumber) {
    const user = await this.model
      .findOne({ phoneNumber })
      .select("_id isActive")
      .lean();
    const canReceive = Boolean(user && user.isActive);

    const result = await otpService.send(phoneNumber, "reset", {
      deliver: canReceive,
    });
    return { message: FORGOT_MESSAGE, ...result };
  }

  async resetPassword(phoneNumber, otp, newPassword) {
    await otpService.verify(phoneNumber, otp, "reset");

    const user = await this.model.findOne({ phoneNumber });
    if (!user || !user.isActive) {
      throw createError.BadRequest("بازیابی رمز عبور برای این شماره ممکن نیست");
    }

    user.password = newPassword;
    await user.save();
    return true;
  }

  async getUserById(userId) {
    const user = await this.model.findById(userId).select("+password");
    if (!user) throw createError.NotFound("کاربر یافت نشد");
    return user;
  }
}

module.exports = new AuthService();
