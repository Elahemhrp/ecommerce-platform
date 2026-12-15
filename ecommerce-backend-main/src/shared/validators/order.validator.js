const Joi = require("joi");
const {
  objectId,
  booleanQuery,
  dateQuery,
  pagination,
} = require("./common.validator");
const { normalizePhone } = require("../utils/phone.util");

const ORDER_STATUSES = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];
const PAYMENT_STATUSES = ["pending", "success", "failed", "refunded"];
const SHIPPING_TYPES = ["normal", "express"];
const ORDER_SORT_KEYS = ["newest", "oldest", "amount_desc", "amount_asc"];

const checkoutSchema = Joi.object({
  shippingType: Joi.string()
    .valid(...SHIPPING_TYPES)
    .empty("")
    .default("normal")
    .messages({ "any.only": "نوع ارسال باید normal یا express باشد." }),
  firstName: Joi.string().trim().min(2).max(50).empty("").messages({
    "string.min": "نام باید حداقل ۲ حرف باشد.",
    "string.max": "نام حداکثر ۵۰ حرف می‌تواند باشد.",
  }),
  lastName: Joi.string().trim().min(2).max(50).empty("").messages({
    "string.min": "نام خانوادگی باید حداقل ۲ حرف باشد.",
    "string.max": "نام خانوادگی حداکثر ۵۰ حرف می‌تواند باشد.",
  }),
  address: Joi.string().trim().max(500).empty(""),
  city: Joi.string().trim().max(100).empty(""),
  province: Joi.string().trim().max(100).empty(""),
  postalCode: Joi.string()
    .pattern(/^\d{10}$/)
    .empty("")
    .messages({ "string.pattern.base": "کد پستی باید ۱۰ رقم باشد." }),
  // شماره موبایل گیرنده (می‌تواند با شماره‌ی حساب کاربر فرق داشته باشد)
  recipientPhone: Joi.string()
    .trim()
    .empty("")
    .custom((value, helpers) => {
      const normalized = normalizePhone(value);
      if (!normalized) return helpers.error("phone.invalid");
      return normalized;
    })
    .messages({
      "phone.invalid": "شماره تماس گیرنده معتبر نیست (مثال: 09123456789)",
      "string.base": "شماره تماس گیرنده معتبر نیست.",
    }),
  // توضیحات اختیاری برای پیک / فروشنده
  note: Joi.string().trim().max(500).empty("").messages({
    "string.max": "توضیحات حداکثر ۵۰۰ کاراکتر می‌تواند باشد.",
  }),
  longitude: Joi.number().min(-180).max(180).empty(""),
  latitude: Joi.number().min(-90).max(90).empty(""),
});

const orderIdParamSchema = Joi.object({
  id: Joi.number().integer().min(1).required().messages({
    "number.base": "شناسه سفارش نامعتبر است.",
    "number.integer": "شناسه سفارش نامعتبر است.",
    "number.min": "شناسه سفارش نامعتبر است.",
    "any.required": "شناسه سفارش الزامی است.",
  }),
});

const updateOrderStatusSchema = Joi.object({
  status: Joi.string()
    .valid("shipped", "delivered", "cancelled")
    .required()
    .messages({
      "any.only":
        "وضعیت جدید باید یکی از shipped، delivered یا cancelled باشد.",
      "string.empty": "وضعیت جدید الزامی است.",
      "any.required": "وضعیت جدید الزامی است.",
    }),
});

const statusField = Joi.string()
  .valid(...ORDER_STATUSES)
  .empty("")
  .messages({
    "any.only": `وضعیت باید یکی از این‌ها باشد: ${ORDER_STATUSES.join("، ")}`,
  });

const paymentStatusField = Joi.string()
  .valid(...PAYMENT_STATUSES)
  .empty("")
  .messages({
    "any.only": `وضعیت پرداخت باید یکی از این‌ها باشد: ${PAYMENT_STATUSES.join("، ")}`,
  });

const amountField = (label) =>
  Joi.number()
    .min(0)
    .empty("")
    .messages({
      "number.base": `${label} باید عدد باشد`,
      "number.min": `${label} نمی‌تواند منفی باشد`,
    });

const listFields = {
  ...pagination({ defaultLimit: 20, maxLimit: 100 }),
  status: statusField,
  paymentStatus: paymentStatusField,
  minAmount: amountField("حداقل مبلغ"),
  maxAmount: amountField("حداکثر مبلغ"),
  createdFrom: dateQuery("تاریخ شروع"),
  createdTo: dateQuery("تاریخ پایان"),
  sort: Joi.string()
    .valid(...ORDER_SORT_KEYS)
    .empty("")
    .messages({
      "any.only": `مرتب‌سازی باید یکی از این‌ها باشد: ${ORDER_SORT_KEYS.join("، ")}`,
    }),
};

const checkRanges = (value, helpers) => {
  if (
    value.minAmount != null &&
    value.maxAmount != null &&
    value.minAmount > value.maxAmount
  ) {
    return helpers.message("حداقل مبلغ نمی‌تواند از حداکثر مبلغ بیشتر باشد");
  }
  if (
    value.createdFrom &&
    value.createdTo &&
    value.createdFrom > value.createdTo
  ) {
    return helpers.message("تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد");
  }
  if (value.paidFrom && value.paidTo && value.paidFrom > value.paidTo) {
    return helpers.message(
      "تاریخ شروع پرداخت نمی‌تواند بعد از تاریخ پایان باشد",
    );
  }
  return value;
};

const listMyOrdersQuerySchema = Joi.object(listFields).custom(checkRanges);

const adminListOrdersQuerySchema = Joi.object({
  ...listFields,
  shippingType: Joi.string()
    .valid(...SHIPPING_TYPES)
    .empty("")
    .messages({ "any.only": "نوع ارسال باید normal یا express باشد." }),
  userId: objectId("شناسه کاربر").empty(""),
  discountCode: Joi.string().trim().max(50).empty(""),
  hasDiscount: booleanQuery(),
  search: Joi.string().trim().max(100).empty(""),
  paidFrom: dateQuery("تاریخ شروع پرداخت"),
  paidTo: dateQuery("تاریخ پایان پرداخت"),
}).custom(checkRanges);

module.exports = {
  checkoutSchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
  listMyOrdersQuerySchema,
  adminListOrdersQuerySchema,
};
