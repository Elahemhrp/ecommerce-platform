const Joi = require("joi");

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

const objectId = (label = "شناسه") =>
  Joi.string()
    .pattern(OBJECT_ID)
    .messages({
      "string.pattern.base": `${label} نامعتبر است`,
      "string.empty": `${label} نامعتبر است`,
      "string.base": `${label} نامعتبر است`,
    });

// "a,b,c" یا پارامتر تکراری را به آرایه تبدیل و آیتم‌ها را اعتبارسنجی می‌کند
const csvList = (itemSchema, { max = 100, label = "لیست" } = {}) =>
  Joi.any()
    .custom((value, helpers) => {
      const raw = Array.isArray(value) ? value : [value];
      const flat = raw
        .flatMap((v) => String(v).split(","))
        .map((v) => v.trim())
        .filter(Boolean);
      const unique = [...new Set(flat)];

      if (unique.length > max) return helpers.error("list.max", { max });

      const { error, value: items } = Joi.array()
        .items(itemSchema)
        .validate(unique);
      if (error) return helpers.error("list.invalid");
      return items;
    })
    .messages({
      "list.max": `${label} حداکثر {{#max}} مورد می‌تواند باشد`,
      "list.invalid": `مقدار ${label} نامعتبر است`,
    });

const booleanQuery = () =>
  Joi.boolean()
    .truthy("1", "yes")
    .falsy("0", "no")
    .empty("")
    .messages({ "boolean.base": "مقدار باید true یا false باشد" });

const dateQuery = (label = "تاریخ") =>
  Joi.date()
    .iso()
    .empty("")
    .messages({
      "date.base": `${label} نامعتبر است (مثال: 2026-10-10)`,
      "date.format": `${label} نامعتبر است (مثال: 2026-10-10)`,
    });

const pagination = ({ defaultLimit = 20, maxLimit = 100 } = {}) => ({
  page: Joi.number().integer().min(1).empty("").default(1).messages({
    "number.base": "شماره صفحه باید عدد باشد",
    "number.min": "شماره صفحه باید حداقل ۱ باشد",
  }),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(maxLimit)
    .empty("")
    .default(defaultLimit)
    .messages({
      "number.base": "limit باید عدد باشد",
      "number.min": "limit باید حداقل ۱ باشد",
      "number.max": `limit حداکثر ${maxLimit} می‌تواند باشد`,
    }),
});

// روی کل آبجکت کوئری اجرا می‌شود: .custom(orderedRange("minPrice", "maxPrice", "پیام"))
const orderedRange = (minKey, maxKey, message) => (value, helpers) => {
  const min = value[minKey];
  const max = value[maxKey];
  if (min != null && max != null && min > max) return helpers.message(message);
  return value;
};

// کوئری مشترک حذف گروهی: دقیقاً یکی از ids یا all=true
const bulkDeleteQuerySchema = Joi.object({
  ids: csvList(objectId("شناسه"), { max: 100, label: "شناسه‌ها" }).empty(""),
  all: booleanQuery(),
  confirmationToken: Joi.string().trim().max(2000).empty(""),
}).custom((value, helpers) => {
  const hasIds = Array.isArray(value.ids) && value.ids.length > 0;
  const hasAll = value.all === true;
  if (hasIds === hasAll) {
    return helpers.message(
      "دقیقاً یکی از ids (حذف انتخابی) یا all=true (حذف همه) را ارسال کنید",
    );
  }
  return value;
});

module.exports = {
  OBJECT_ID,
  objectId,
  csvList,
  booleanQuery,
  dateQuery,
  pagination,
  orderedRange,
  bulkDeleteQuerySchema,
};
