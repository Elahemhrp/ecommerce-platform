const Joi = require("joi");
const {
  objectId,
  booleanQuery,
  dateQuery,
  pagination,
  bulkDeleteQuerySchema,
} = require("./common.validator");

const DISCOUNT_TYPES = ["percentage", "fixed"];
const DISCOUNT_SORT_KEYS = [
  "newest",
  "oldest",
  "expires_asc",
  "expires_desc",
  "most_used",
];

const createDiscountSchema = Joi.object({
  code: Joi.string()
    .trim()
    .uppercase()
    .pattern(/^[A-Z0-9_-]{3,30}$/)
    .required()
    .messages({
      "string.empty": "کد تخفیف الزامی است.",
      "string.pattern.base":
        "کد تخفیف باید ۳ تا ۳۰ کاراکتر و فقط شامل حروف انگلیسی، عدد، - و _ باشد.",
      "any.required": "کد تخفیف الزامی است.",
    }),
  type: Joi.string()
    .valid(...DISCOUNT_TYPES)
    .required()
    .messages({
      "any.only": "نوع تخفیف باید percentage یا fixed باشد.",
      "string.empty": "نوع تخفیف الزامی است.",
      "any.required": "نوع تخفیف الزامی است.",
    }),
  value: Joi.number()
    .required()
    .when("type", {
      is: "percentage",
      then: Joi.number().greater(0).max(100),
      otherwise: Joi.number().integer().min(1),
    })
    .messages({
      "number.base": "مقدار تخفیف باید عدد باشد.",
      "number.greater": "درصد تخفیف باید بیشتر از ۰ باشد.",
      "number.max": "درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد.",
      "number.integer": "مبلغ تخفیف باید عدد صحیح (تومان) باشد.",
      "number.min": "مبلغ تخفیف باید حداقل ۱ تومان باشد.",
      "any.required": "مقدار تخفیف الزامی است.",
    }),
  maxDiscount: Joi.number()
    .integer()
    .min(1)
    .empty("")
    .when("type", { is: "fixed", then: Joi.forbidden() })
    .messages({
      "any.unknown": "سقف تخفیف فقط برای تخفیف درصدی قابل استفاده است.",
      "number.base": "سقف تخفیف باید عدد باشد.",
      "number.integer": "سقف تخفیف باید عدد صحیح (تومان) باشد.",
      "number.min": "سقف تخفیف باید حداقل ۱ تومان باشد.",
    }),
  minOrderAmount: Joi.number().integer().min(0).empty("").default(0).messages({
    "number.base": "حداقل مبلغ سبد باید عدد باشد.",
    "number.integer": "حداقل مبلغ سبد باید عدد صحیح (تومان) باشد.",
    "number.min": "حداقل مبلغ سبد نمی‌تواند منفی باشد.",
  }),
  // null (تو JSON) یا خالی یعنی نامحدود
  maxUses: Joi.number().integer().min(1).empty("").allow(null).messages({
    "number.base": "حداکثر تعداد استفاده باید عدد باشد.",
    "number.integer": "حداکثر تعداد استفاده باید عدد صحیح باشد.",
    "number.min": "حداکثر تعداد استفاده باید حداقل ۱ باشد.",
  }),
  expiresAt: Joi.date().iso().greater("now").required().messages({
    "date.base": "تاریخ انقضا نامعتبر است.",
    "date.format":
      "تاریخ انقضا باید به‌صورت ISO باشد (مثال: 2026-12-31T23:59:59Z).",
    "date.greater": "تاریخ انقضا باید در آینده باشد.",
    "any.required": "تاریخ انقضا الزامی است.",
  }),
  isActive: Joi.boolean().empty("").default(true),
  // خالی یا null یعنی کد برای همه کاربران است
  userId: objectId("شناسه کاربر").empty("").allow(null),
});

const validateDiscountSchema = Joi.object({
  code: Joi.string().trim().max(50).required().messages({
    "string.empty": "کد تخفیف الزامی است.",
    "any.required": "کد تخفیف الزامی است.",
  }),
});

const listDiscountsQuerySchema = Joi.object({
  ...pagination({ defaultLimit: 20, maxLimit: 100 }),
  search: Joi.string().trim().max(50).empty(""),
  type: Joi.string()
    .valid(...DISCOUNT_TYPES)
    .empty("")
    .messages({ "any.only": "نوع تخفیف باید percentage یا fixed باشد." }),
  isActive: booleanQuery(),
  expired: booleanQuery(),
  exhausted: booleanQuery(),
  userId: objectId("شناسه کاربر").empty(""),
  forEveryone: booleanQuery(),
  createdFrom: dateQuery("تاریخ شروع ساخت"),
  createdTo: dateQuery("تاریخ پایان ساخت"),
  expiresFrom: dateQuery("تاریخ شروع انقضا"),
  expiresTo: dateQuery("تاریخ پایان انقضا"),
  sort: Joi.string()
    .valid(...DISCOUNT_SORT_KEYS)
    .empty("")
    .messages({
      "any.only": `مرتب‌سازی باید یکی از این‌ها باشد: ${DISCOUNT_SORT_KEYS.join("، ")}`,
    }),
}).custom((value, helpers) => {
  if (
    value.createdFrom &&
    value.createdTo &&
    value.createdFrom > value.createdTo
  ) {
    return helpers.message("تاریخ شروع ساخت نمی‌تواندبعد از تاریخ پایان باشد");
  }
  if (
    value.expiresFrom &&
    value.expiresTo &&
    value.expiresFrom > value.expiresTo
  ) {
    return helpers.message(
      "تاریخ شروع انقضا نمی‌تواند بعد از تاریخ پایان باشد",
    );
  }
  if (value.userId && value.forEveryone === true) {
    return helpers.message(
      "userId و forEveryone=true با هم قابل استفاده نیستند",
    );
  }
  return value;
});

// expired فقط همراه all=true: «حذف همه کدهای منقضی (یا فقط منقضی‌نشده)»
const bulkDeleteDiscountsQuerySchema = bulkDeleteQuerySchema.keys({
  expired: Joi.when("all", {
    is: Joi.boolean().valid(true).required(),
    then: booleanQuery(),
    otherwise: Joi.any()
      .forbidden()
      .messages({
        "any.unknown": "پارامتر expired فقط همراه all=true مجاز است",
      }),
  }),
});

module.exports = {
  createDiscountSchema,
  validateDiscountSchema,
  listDiscountsQuerySchema,
  bulkDeleteDiscountsQuerySchema,
};
