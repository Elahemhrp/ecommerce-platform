const Joi = require("joi");
const { objectId, dateQuery, pagination } = require("./common.validator");

const CATEGORIES = ["payment", "order", "product", "technical", "other"];
const PRIORITIES = ["low", "medium", "high", "critical"];
const STATUSES = ["open", "pending", "answered", "closed"];
const SORT_KEYS = ["updated", "newest", "oldest", "priority"];

const orderIdField = Joi.number().integer().min(1).empty("").messages({
  "number.base": "شناسه سفارش باید عدد باشد.",
  "number.integer": "شناسه سفارش باید عدد صحیح باشد.",
  "number.min": "شناسه سفارش نامعتبر است.",
});

const createTicketSchema = Joi.object({
  subject: Joi.string().trim().min(3).max(200).required().messages({
    "string.empty": "موضوع تیکت الزامی است.",
    "string.min": "موضوع تیکت باید حداقل ۳ کاراکتر باشد.",
    "string.max": "موضوع تیکت حداکثر ۲۰۰ کاراکتر می‌تواند باشد.",
    "any.required": "موضوع تیکت الزامی است.",
  }),
  text: Joi.string().trim().min(5).max(5000).required().messages({
    "string.empty": "متن پیام الزامی است.",
    "string.min": "متن پیام باید حداقل ۵ کاراکتر باشد.",
    "string.max": "متن پیام حداکثر ۵۰۰۰ کاراکتر می‌تواند باشد.",
    "any.required": "متن پیام الزامی است.",
  }),
  priority: Joi.string()
    .valid(...PRIORITIES)
    .empty("")
    .default("medium")
    .messages({
      "any.only": `اولویت باید یکی از این‌ها باشد: ${PRIORITIES.join("، ")}`,
    }),
  category: Joi.string()
    .valid(...CATEGORIES)
    .empty("")
    .default("other")
    .messages({
      "any.only": `دسته‌بندی باید یکی از این‌ها باشد: ${CATEGORIES.join("، ")}`,
    }),
  orderId: orderIdField,
});

const replyTicketSchema = Joi.object({
  text: Joi.string().trim().min(1).max(5000).required().messages({
    "string.empty": "متن پیام الزامی است.",
    "string.max": "متن پیام حداکثر ۵۰۰۰ کاراکتر می‌تواند باشد.",
    "any.required": "متن پیام الزامی است.",
  }),
});

const ticketIdParamSchema = Joi.object({
  id: Joi.number().integer().min(1).required().messages({
    "number.base": "شناسه تیکت نامعتبر است.",
    "number.integer": "شناسه تیکت نامعتبر است.",
    "number.min": "شناسه تیکت نامعتبر است.",
    "any.required": "شناسه تیکت الزامی است.",
  }),
});

const listFields = {
  ...pagination({ defaultLimit: 20, maxLimit: 100 }),
  status: Joi.string()
    .valid(...STATUSES)
    .empty("")
    .messages({
      "any.only": `وضعیت باید یکی از این‌ها باشد: ${STATUSES.join("، ")}`,
    }),
  priority: Joi.string()
    .valid(...PRIORITIES)
    .empty("")
    .messages({
      "any.only": `اولویت باید یکی از این‌ها باشد: ${PRIORITIES.join("، ")}`,
    }),
  category: Joi.string()
    .valid(...CATEGORIES)
    .empty("")
    .messages({
      "any.only": `دسته‌بندی باید یکی از این‌ها باشد: ${CATEGORIES.join("، ")}`,
    }),
  orderId: orderIdField,
  search: Joi.string().trim().max(100).empty(""),
  createdFrom: dateQuery("تاریخ شروع"),
  createdTo: dateQuery("تاریخ پایان"),
  sort: Joi.string()
    .valid(...SORT_KEYS)
    .empty("")
    .messages({
      "any.only": `مرتب‌سازی باید یکی از این‌ها باشد: ${SORT_KEYS.join("، ")}`,
    }),
};

const checkDates = (value, helpers) => {
  if (
    value.createdFrom &&
    value.createdTo &&
    value.createdFrom > value.createdTo
  ) {
    return helpers.message("تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد");
  }
  return value;
};

const listMyTicketsQuerySchema = Joi.object(listFields).custom(checkDates);

const adminListTicketsQuerySchema = Joi.object({
  ...listFields,
  userId: objectId("شناسه کاربر").empty(""),
}).custom(checkDates);

module.exports = {
  createTicketSchema,
  replyTicketSchema,
  ticketIdParamSchema,
  listMyTicketsQuerySchema,
  adminListTicketsQuerySchema,
};
