const Joi = require("joi");
const { booleanQuery, dateQuery, pagination } = require("./common.validator");
const { normalizePhone, toEnglishDigits } = require("../utils/phone.util");

const USER_SORT_KEYS = ["newest", "oldest", "name", "last_login"];

const phoneField = Joi.string()
  .trim()
  .custom((value, helpers) => {
    const normalized = normalizePhone(value);
    if (!normalized) return helpers.error("phone.invalid");
    return normalized;
  })
  .messages({
    "phone.invalid": "شماره موبایل معتبر نیست (مثال: 09123456789)",
    "string.empty": "شماره موبایل نمی‌تواند خالی باشد.",
    "string.base": "شماره موبایل نامعتبر است.",
    "any.required": "شماره موبایل الزامی است.",
  });

const otpField = Joi.string()
  .trim()
  .custom((value, helpers) => {
    const code = toEnglishDigits(value);
    if (!/^\d{5}$/.test(code)) return helpers.error("otp.invalid");
    return code;
  })
  .messages({
    "otp.invalid": "کد تایید باید ۵ رقم باشد.",
    "string.empty": "کد تایید الزامی است.",
    "string.base": "کد تایید نامعتبر است.",
    "any.required": "کد تایید الزامی است.",
  });

const passwordField = Joi.string().min(6).max(30).messages({
  "string.min": "رمز عبور باید حداقل ۶ کاراکتر باشد.",
  "string.max": "رمز عبور حداکثر ۳۰ کاراکتر می‌تواند باشد.",
  "string.empty": "رمز عبور الزامی است.",
  "any.required": "رمز عبور الزامی است.",
});

const emailField = Joi.string()
  .trim()
  .lowercase()
  .max(100)
  .email({ tlds: { allow: false } })
  .messages({
    "string.email": "فرمت ایمیل نامعتبر است.",
    "string.max": "ایمیل حداکثر ۱۰۰ کاراکتر می‌تواند باشد.",
  });

const nameField = (label) =>
  Joi.string()
    .trim()
    .min(2)
    .max(50)
    .empty("")
    .messages({
      "string.min": `${label} باید حداقل ۲ حرف باشد.`,
      "string.max": `${label} حداکثر ۵۰ حرف می‌تواند باشد.`,
    });

const identifierField = Joi.string()
  .trim()
  .required()
  .custom((value, helpers) => {
    const phone = normalizePhone(value);
    if (phone) return phone;

    const email = value.toLowerCase();
    const { error } = Joi.string()
      .email({ tlds: { allow: false } })
      .validate(email);
    if (error) return helpers.error("identifier.invalid");
    return email;
  })
  .messages({
    "identifier.invalid": "شماره موبایل یا ایمیل معتبر نیست.",
    "string.empty": "شماره موبایل یا ایمیل الزامی است.",
    "any.required": "شماره موبایل یا ایمیل الزامی است.",
  });

const registerSchema = Joi.object({
  phoneNumber: phoneField.required(),
  otp: otpField.required(),
  password: passwordField.required(),
  email: emailField.empty(""),
  firstName: nameField("نام"),
  lastName: nameField("نام خانوادگی"),
});

const loginSchema = Joi.object({
  identifier: identifierField,
  password: Joi.string().max(128).required().messages({
    "string.empty": "رمز عبور الزامی است.",
    "any.required": "رمز عبور الزامی است.",
  }),
});

const phoneSchema = Joi.object({
  phoneNumber: phoneField.required(),
});

const otpSchema = Joi.object({
  phoneNumber: phoneField.required(),
  otp: otpField.required(),
});

const resetPasswordSchema = Joi.object({
  phoneNumber: phoneField.required(),
  otp: otpField.required(),
  newPassword: passwordField.required().messages({
    "any.required": "رمز عبور جدید الزامی است.",
  }),
});

const updateProfileSchema = Joi.object({
  firstName: nameField("نام"),
  lastName: nameField("نام خانوادگی"),
  email: emailField.allow("", null),
  address: Joi.string().trim().max(500).allow("", null).messages({
    "string.max": "آدرس حداکثر ۵۰۰ کاراکتر می‌تواند باشد.",
  }),
  avatar: Joi.string().uri().allow("", null).messages({
    "string.uri": "آدرس تصویر نامعتبر است.",
  }),
})
  .min(1)
  .messages({
    "object.min": "حداقل یک فیلد برای ویرایش لازم است.",
    "object.unknown": "فیلد {{#label}} قابل ویرایش نیست.",
  });

// اگر کاربر با OTP آمده و رمز ندارد، پس رمز فعلی برایش لازم نیست
const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().max(128).empty("").messages({
    "string.max": "رمز عبور فعلی نامعتبر است.",
  }),
  newPassword: passwordField
    .required()
    .invalid(Joi.ref("currentPassword"))
    .messages({
      "any.invalid": "رمز عبور جدید باید با رمز فعلی متفاوت باشد.",
      "any.required": "رمز عبور جدید الزامی است.",
    }),
});

const adminListUsersQuerySchema = Joi.object({
  ...pagination({ defaultLimit: 20, maxLimit: 100 }),
  search: Joi.string().trim().max(100).empty(""),
  role: Joi.string()
    .valid("user", "admin")
    .empty("")
    .messages({ "any.only": "نقش باید user یا admin باشد." }),
  isActive: booleanQuery(),
  createdFrom: dateQuery("تاریخ شروع ثبت‌نام"),
  createdTo: dateQuery("تاریخ پایان ثبت‌نام"),
  lastLoginFrom: dateQuery("تاریخ شروع آخرین ورود"),
  lastLoginTo: dateQuery("تاریخ پایان آخرین ورود"),
  sort: Joi.string()
    .valid(...USER_SORT_KEYS)
    .empty("")
    .messages({
      "any.only": `مرتب‌سازی باید یکی از این‌ها باشد: ${USER_SORT_KEYS.join("، ")}`,
    }),
}).custom((value, helpers) => {
  if (
    value.createdFrom &&
    value.createdTo &&
    value.createdFrom > value.createdTo
  ) {
    return helpers.message(
      "تاریخ شروع ثبت‌نام نمی‌تواند بعد از تاریخ پایان باشد",
    );
  }
  if (
    value.lastLoginFrom &&
    value.lastLoginTo &&
    value.lastLoginFrom > value.lastLoginTo
  ) {
    return helpers.message(
      "تاریخ شروع آخرین ورود نمی‌تواند بعد از تاریخ پایان باشد",
    );
  }
  return value;
});

module.exports = {
  registerSchema,
  loginSchema,
  phoneSchema,
  otpSchema,
  resetPasswordSchema,
  updateProfileSchema,
  changePasswordSchema,
  adminListUsersQuerySchema,
};
