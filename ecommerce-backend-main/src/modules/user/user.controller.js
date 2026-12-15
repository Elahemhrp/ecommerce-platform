const userService = require("./user.service");
const autoBind = require("auto-bind");
const ApiResponse = require("../../shared/utils/apiResponse");
const {
  TOKEN_COOKIE,
  signToken,
  getCookieOptions,
} = require("../../shared/utils/token.util");

class UserController {
  constructor() {
    this.service = userService;
    autoBind(this);
  }

  async getMyProfile(req, res, next) {
    try {
      const profile = await this.service.getProfile(req.user._id);
      return ApiResponse.success(res, 200, "پروفایل کاربر", profile);
    } catch (error) {
      next(error);
    }
  }

  async updateMyProfile(req, res, next) {
    try {
      const profile = await this.service.updateProfile(req.user._id, req.body);
      return ApiResponse.success(
        res,
        200,
        "پروفایل با موفقیت بروزرسانی شد",
        profile,
      );
    } catch (error) {
      next(error);
    }
  }

  async updateMyLocation(req, res, next) {
    try {
      const user = await this.service.updateLocation(req.user._id, req.body);
      return ApiResponse.success(res, 200, "آدرس با موفقیت ذخیره شد", user);
    } catch (error) {
      next(error);
    }
  }

  async getMyAddresses(req, res, next) {
    try {
      const user = await this.service.getProfile(req.user._id);
      return ApiResponse.success(res, 200, "آدرس‌های من", user.addresses || []);
    } catch (error) {
      next(error);
    }
  }

  async replaceMyAddresses(req, res, next) {
    try {
      const user = await this.service.replaceAddresses(
        req.user._id,
        req.body.addresses,
      );
      return ApiResponse.success(res, 200, "آدرس‌ها ذخیره شد", user);
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req, res, next) {
    try {
      const { currentPassword, newPassword } = req.body;
      await this.service.changePassword(
        req.user._id,
        currentPassword,
        newPassword,
      );

      const token = signToken(req.user._id);
      res.cookie(TOKEN_COOKIE, token, getCookieOptions());
      return ApiResponse.success(res, 200, "رمز عبور با موفقیت تغییر کرد", {
        token,
      });
    } catch (error) {
      next(error);
    }
  }

  async getAllUsers(req, res, next) {
    try {
      const result = await this.service.getAllUsers(req.query);
      return ApiResponse.success(
        res,
        200,
        "لیست کاربران",
        result.users,
        result.pagination,
      );
    } catch (error) {
      next(error);
    }
  }

  async toggleUserStatus(req, res, next) {
    try {
      const user = await this.service.toggleUserStatus(
        req.params.id,
        req.user._id,
      );
      return ApiResponse.success(
        res,
        200,
        `کاربر ${user.isActive ? "فعال" : "مسدود"} شد`,
        user,
      );
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserController();
