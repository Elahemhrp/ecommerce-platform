const Joi = require("joi");
const { OPTION_TYPES } = require("../../modules/option/option.model");
const {
  objectId,
  booleanQuery,
  pagination,
  bulkDeleteQuerySchema,
} = require("./common.validator");

const OPTION_SORT_KEYS = ["order", "newest", "oldest", "title"];

const title = Joi.string().trim().max(100).messages({
  "any.required": "عنوان ویژگی الزامی است",
  "string.empty": "عنوان ویژگی نمی‌تواند خالی باشد",
  "string.max": "عنوان ویژگی حداکثر ۱۰۰ کاراکتر می‌تواند باشد",
});

const values = Joi.array().items(Joi.string().trim()).single();

const unit = Joi.string().trim().max(50).allow(null, "");
const guide = Joi.string().trim().max(500).allow(null, "");

const createOptionSchema = Joi.object({
  title: title.required(),
  key: Joi.string()
    .trim()
    .lowercase()
    .pattern(/^[a-z][a-z0-9_]*$/)
    .required()
    .messages({
      "string.pattern.base":
        "کلید فقط شامل حروف کوچک انگلیسی، عدد و _ باشد و با حرف شروع شود",
      "string.empty": "کلید ویژگی الزامی است",
      "any.required": "کلید ویژگی الزامی است",
    }),
  type: Joi.string()
    .valid(...OPTION_TYPES)
    .required()
    .messages({
      "any.only": "نوع ویژگی نامعتبر است",
      "any.required": "نوع ویژگی الزامی است",
    }),
  values: values.when("type", {
    is: Joi.string().valid("select", "multiselect").required(),
    then: Joi.array().min(1).required().messages({
      "array.min":
        "برای نوع select و multiselect باید حداقل یک مقدار مجاز تعریف شود",
      "any.required": "مقادیر مجاز برای این نوع الزامی است",
    }),
  }),
  unit,
  min: Joi.number().empty("").allow(null),
  max: Joi.number()
    .empty("")
    .allow(null)
    .when("min", {
      is: Joi.number().required(),
      then: Joi.number()
        .min(Joi.ref("min"))
        .messages({ "number.min": "حداکثر نمی‌تواند از حداقل کمتر باشد" }),
    }),
  guide,
  required: Joi.boolean().empty("").default(false),
  isFilterable: Joi.boolean().empty("").default(false),
  order: Joi.number().integer().empty("").default(0),
  category: objectId("شناسه دسته‌بندی")
    .required()
    .messages({ "any.required": "شناسه دسته‌بندی الزامی است" }),
});

// Bulk create takes JSON only because the body is an array
const bulkCreateOptionsSchema = Joi.array()
  .items(createOptionSchema)
  .min(1)
  .max(100)
  .required()
  .messages({
    "array.base": "بدنه درخواست باید آرایه‌ای از ویژگی‌ها باشد.",
    "array.min": "حداقل یک ویژگی لازم است.",
    "array.max": "حداکثر ۱۰۰ ویژگی تو هر درخواست مجاز است.",
    "any.required": "لیست ویژگی‌ها الزامی است.",
  });

const updateOptionSchema = Joi.object({
  title,
  values,
  unit,
  min: Joi.number().empty("").allow(null),
  max: Joi.number().empty("").allow(null),
  guide,
  required: Joi.boolean().empty(""),
  isFilterable: Joi.boolean().empty(""),
  order: Joi.number().integer().empty(""),
})
  .min(1)
  .messages({
    "object.min": "حداقل یک فیلد برای ویرایش لازم است",
    "object.unknown": "فیلد {{#label}} قابل ویرایش نیست",
  });

const categoryOptionsQuerySchema = Joi.object({
  isFilterable: booleanQuery(),
  required: booleanQuery(),
});

const listOptionsQuerySchema = Joi.object({
  ...pagination({ defaultLimit: 20, maxLimit: 100 }),
  category: objectId("شناسه دسته‌بندی").empty(""),
  type: Joi.string()
    .valid(...OPTION_TYPES)
    .empty("")
    .messages({ "any.only": "نوع ویژگی نامعتبر است" }),
  required: booleanQuery(),
  isFilterable: booleanQuery(),
  search: Joi.string().trim().max(100).empty(""),
  sort: Joi.string()
    .valid(...OPTION_SORT_KEYS)
    .empty("")
    .messages({
      "any.only": `مرتب‌سازی باید یکی از این‌ها باشد: ${OPTION_SORT_KEYS.join("، ")}`,
    }),
});

const bulkDeleteOptionsQuerySchema = bulkDeleteQuerySchema.keys({
  category: Joi.when("all", {
    is: Joi.boolean().valid(true).required(),
    then: objectId("شناسه دسته‌بندی").empty(""),
    otherwise: Joi.any().forbidden().messages({
      "any.unknown": "پارامتر category فقط همراه all=true مجاز است",
    }),
  }),
});

module.exports = {
  createOptionSchema,
  bulkCreateOptionsSchema,
  updateOptionSchema,
  categoryOptionsQuerySchema,
  listOptionsQuerySchema,
  bulkDeleteOptionsQuerySchema,
};
