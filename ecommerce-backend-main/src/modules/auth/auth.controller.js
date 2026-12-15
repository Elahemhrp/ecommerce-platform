const authService = require("./auth.service");
const autoBind = require("auto-bind");
const ApiResponse = require("../../shared/utils/apiResponse");
const {
  TOKEN_COOKIE,
  getCookieOptions,
} = require("../../shared/utils/token.util");

class AuthController {
  constructor() {
    this.service = authService;
    autoBind(this);
  }

  async register(req, res, next) {
    try {
      const { user, token } = await this.service.register(req.body);
      res.cookie(TOKEN_COOKIE, token, getCookieOptions());
      return ApiResponse.created(res, "ثبت‌نام با موفقیت انجام شد", {
        user,
        token,
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req, res, next) {
    try {
      const { identifier, password } = req.body;
      const { user, token } = await this.service.login(identifier, password);
      res.cookie(TOKEN_COOKIE, token, getCookieOptions());
      return ApiResponse.success(res, 200, "ورود موفقیت‌آمیز بود", {
        user,
        token,
      });
    } catch (error) {
      next(error);
    }
  }

  async sendOtp(req, res, next) {
    try {
      const result = await this.service.sendLoginOtp(req.body.phoneNumber);
      return ApiResponse.success(res, 200, "کد تایید ارسال شد", result);
    } catch (error) {
      next(error);
    }
  }

  async verifyOtp(req, res, next) {
    try {
      const { phoneNumber, otp } = req.body;
      const { user, token, isNewUser } = await this.service.loginWithOtp(
        phoneNumber,
        otp,
      );
      res.cookie(TOKEN_COOKIE, token, getCookieOptions());

      const data = { user, token, isNewUser };
      return isNewUser
        ? ApiResponse.created(res, "حساب کاربری شما ساخته شد", data)
        : ApiResponse.success(res, 200, "ورود موفقیت‌آمیز بود", data);
    } catch (error) {
      next(error);
    }
  }

  async forgotPassword(req, res, next) {
    try {
      const { message, ...data } = await this.service.forgotPassword(
        req.body.phoneNumber,
      );
      return ApiResponse.success(res, 200, message, data);
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req, res, next) {
    try {
      const { phoneNumber, otp, newPassword } = req.body;
      await this.service.resetPassword(phoneNumber, otp, newPassword);
      return ApiResponse.success(
        res,
        200,
        "رمز عبور با موفقیت تغییر کرد؛ با رمز جدید وارد شوید",
      );
    } catch (error) {
      next(error);
    }
  }

  async logout(req, res, next) {
    try {
      res.clearCookie(TOKEN_COOKIE);
      return ApiResponse.success(res, 200, "با موفقیت خارج شدید");
    } catch (error) {
      next(error);
    }
  }

  async getMe(req, res, next) {
    try {
      const user = await this.service.getUserById(req.user._id);
      return ApiResponse.success(res, 200, "اطلاعات کاربر", user);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
