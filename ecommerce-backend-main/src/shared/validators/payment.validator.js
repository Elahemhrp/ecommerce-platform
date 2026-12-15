const Joi = require("joi");
const { objectId, dateQuery, pagination } = require("./common.validator");

const PAYMENT_STATUSES = ["pending", "success", "failed", "refunded"];
const GATEWAYS = ["zarinpal", "idpay", "nextpay"];
const PAYMENT_SORT_KEYS = ["newest", "oldest", "amount_desc", "amount_asc"];

const verifyPaymentQuerySchema = Joi.object({
  Authority: Joi.string().trim().max(100).required().messages({
    "string.empty": "کد تراکنش ارسال نشده است.",
    "any.required": "کد تراکنش ارسال نشده است.",
  }),
  Status: Joi.string().trim().max(10).empty(""),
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
  status: Joi.string()
    .valid(...PAYMENT_STATUSES)
    .empty("")
    .messages({
      "any.only": `وضعیت باید یکی از این‌ها باشد: ${PAYMENT_STATUSES.join("، ")}`,
    }),
  gateway: Joi.string()
    .valid(...GATEWAYS)
    .empty("")
    .messages({
      "any.only": `درگاه باید یکی از این‌ها باشد: ${GATEWAYS.join("، ")}`,
    }),
  orderId: Joi.number().integer().min(1).empty("").messages({
    "number.base": "شناسه سفارش باید عدد باشد.",
    "number.integer": "شناسه سفارش باید عدد صحیح باشد.",
    "number.min": "شناسه سفارش نامعتبر است.",
  }),
  minAmount: amountField("حداقل مبلغ"),
  maxAmount: amountField("حداکثر مبلغ"),
  createdFrom: dateQuery("تاریخ شروع"),
  createdTo: dateQuery("تاریخ پایان"),
  sort: Joi.string()
    .valid(...PAYMENT_SORT_KEYS)
    .empty("")
    .messages({
      "any.only": `مرتب‌سازی باید یکی از این‌ها باشد: ${PAYMENT_SORT_KEYS.join("، ")}`,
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
  return value;
};

const listMyPaymentsQuerySchema = Joi.object(listFields).custom(checkRanges);

const adminListPaymentsQuerySchema = Joi.object({
  ...listFields,
  userId: objectId("شناسه کاربر").empty(""),
  search: Joi.string().trim().max(100).empty(""),
}).custom(checkRanges);

module.exports = {
  verifyPaymentQuerySchema,
  listMyPaymentsQuerySchema,
  adminListPaymentsQuerySchema,
};
