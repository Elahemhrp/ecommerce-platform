const UserModel = require("./user.model");
const createError = require("http-errors");
const {
  getPaginationParams,
  formatPaginationData,
} = require("../../shared/utils/pagination");
const {
  isSet,
  escapeRegex,
  resolveSort,
  mongoDateRange,
} = require("../../shared/utils/query.util");

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const PROFILE_FIELDS = ["firstName", "lastName", "email", "address", "avatar"];
const CLEARABLE_FIELDS = ["email", "address", "avatar"];
const LOCATION_TEXT_FIELDS = ["address", "city", "province", "postalCode"];
const SEARCH_FIELDS = ["firstName", "lastName", "email", "phoneNumber"];

const USER_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  name: { firstName: 1, lastName: 1 },
  last_login: { lastLogin: -1 },
};

class UserService {
  constructor() {
    this.model = UserModel;
  }

  _assertObjectId(id) {
    if (!OBJECT_ID.test(String(id))) {
      throw createError.BadRequest("شناسه کاربر نامعتبر است");
    }
  }

  async getProfile(userId) {
    // +password فقط برای ساختن hasPassword است؛ رمز در خروجی JSON حذف می‌شود
    const user = await this.model.findById(userId).select("+password");
    if (!user) throw createError.NotFound("کاربر یافت نشد");
    return user;
  }

  async updateProfile(userId, data = {}) {
    const set = {};
    const unset = {};

    for (const field of PROFILE_FIELDS) {
      if (data[field] === undefined) continue;
      const value = data[field];
      if (
        CLEARABLE_FIELDS.includes(field) &&
        (value === null || value === "")
      ) {
        unset[field] = "";
      } else {
        set[field] = value;
      }
    }

    const update = {};
    if (Object.keys(set).length > 0) update.$set = set;
    if (Object.keys(unset).length > 0) update.$unset = unset;
    if (Object.keys(update).length === 0) return this.getProfile(userId);

    try {
      const user = await this.model
        .findByIdAndUpdate(userId, update, {
          new: true,
          runValidators: true,
        })
        .select("+password");
      if (!user) throw createError.NotFound("کاربر یافت نشد");
      return user;
    } catch (error) {
      if (error.code === 11000) {
        const field = Object.keys(error.keyPattern || {})[0];
        throw createError.Conflict(
          field === "email"
            ? "این ایمیل قبلاً ثبت شده است"
            : "این شماره موبایل قبلاً ثبت شده است",
        );
      }
      throw error;
    }
  }

  // کل آدرس جایگزین می‌شود؛ فیلدهای ارسال‌نشده پاک می‌شوند
  async updateLocation(userId, data = {}) {
    if (data.longitude == null || data.latitude == null) {
      throw createError.BadRequest("مختصات جغرافیایی الزامی است");
    }

    const longitude = Number(data.longitude);
    const latitude = Number(data.latitude);
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
      throw createError.BadRequest("مختصات جغرافیایی نامعتبر است");
    }

    const location = { type: "Point", coordinates: [longitude, latitude] };
    for (const field of LOCATION_TEXT_FIELDS) {
      if (isSet(data[field])) location[field] = data[field];
    }

    const user = await this.model
      .findByIdAndUpdate(
        userId,
        { $set: { location } },
        { new: true, runValidators: true },
      )
      .select("+password");
    if (!user) throw createError.NotFound("کاربر یافت نشد");
    return user;
  }

  // لیست کامل آدرس‌ها جایگزین می‌شود؛ دقیقاً یکی پیش‌فرض می‌ماند.
  // آدرس پیش‌فرض با location کاربر (آدرس تحویل پیش‌فرض سفارش) هم‌گام می‌شود.
  async replaceAddresses(userId, addresses = []) {
    const ids = new Set();
    for (const a of addresses) {
      if (ids.has(a.id)) {
        throw createError.BadRequest("شناسه‌ی آدرس‌ها باید یکتا باشد");
      }
      ids.add(a.id);
    }

    let list = addresses.map((a) => ({ ...a }));
    if (list.length) {
      const flagged = list.findIndex((a) => a.isDefault);
      const keep = flagged === -1 ? 0 : flagged;
      list = list.map((a, i) => ({ ...a, isDefault: i === keep }));
    }

    const update = { $set: { addresses: list } };
    const def = list.find((a) => a.isDefault);
    if (def && Number.isFinite(def.latitude) && Number.isFinite(def.longitude)) {
      const location = {
        type: "Point",
        coordinates: [def.longitude, def.latitude],
      };
      for (const field of LOCATION_TEXT_FIELDS) {
        if (isSet(def[field])) location[field] = def[field];
      }
      update.$set.location = location;
    }

    const user = await this.model
      .findByIdAndUpdate(userId, update, {
        new: true,
        runValidators: true,
      })
      .select("+password");
    if (!user) throw createError.NotFound("کاربر یافت نشد");
    return user;
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = await this.model.findById(userId).select("+password");
    if (!user) throw createError.NotFound("کاربر یافت نشد");

    // کاربری که با کد وارد شده رمز ندارد و رمز فعلی هم لازم نیست
    if (user.password) {
      if (!currentPassword) {
        throw createError.BadRequest("رمز عبور فعلی الزامی است");
      }
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) throw createError.Unauthorized("رمز عبور فعلی اشتباه است");
    }

    user.password = newPassword;
    await user.save();
  }

  _buildListFilter(query = {}) {
    const filter = {};

    if (isSet(query.role)) filter.role = query.role;
    if (typeof query.isActive === "boolean") filter.isActive = query.isActive;

    // هر کلمه باید تو یکی از فیلدها باشد، پس «الهه محرم» هم پیدا می‌شود
    if (isSet(query.search)) {
      const tokens = String(query.search)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 5);
      filter.$and = tokens.map((token) => {
        const regex = { $regex: escapeRegex(token), $options: "i" };
        return { $or: SEARCH_FIELDS.map((field) => ({ [field]: regex })) };
      });
    }

    const createdAt = mongoDateRange(query.createdFrom, query.createdTo);
    if (createdAt) filter.createdAt = createdAt;

    const lastLogin = mongoDateRange(query.lastLoginFrom, query.lastLoginTo);
    if (lastLogin) filter.lastLogin = lastLogin;

    return filter;
  }

  async getAllUsers(query = {}) {
    const filter = this._buildListFilter(query);
    const sort = resolveSort(query.sort, USER_SORTS, USER_SORTS.newest);
    const { size, skip, currentPage } = getPaginationParams(
      query.page,
      query.limit,
    );

    const [users, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(size),
      this.model.countDocuments(filter),
    ]);

    return {
      users,
      pagination: formatPaginationData(total, currentPage, size),
    };
  }

  async toggleUserStatus(userId, actingUserId) {
    this._assertObjectId(userId);
    if (String(userId) === String(actingUserId)) {
      throw createError.BadRequest(
        "نمی‌توانید حساب کاربری خودتان را مسدود کنید",
      );
    }

    const user = await this.model.findById(userId);
    if (!user) throw createError.NotFound("کاربر یافت نشد");

    user.isActive = !user.isActive;
    await user.save();
    return user;
  }
}

module.exports = new UserService();
