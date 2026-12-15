const Joi = require("joi");
const {
  objectId,
  booleanQuery,
  dateQuery,
  pagination,
} = require("./common.validator");

const CATEGORY_SORT_KEYS = ["order", "newest", "oldest", "title"];

const categoryFields = {
  title: Joi.string().trim().min(2).max(100).messages({
    "string.empty": "عنوان دسته‌بندی الزامی است.",
    "string.min": "عنوان دسته‌بندی باید حداقل ۲ کاراکتر باشد.",
    "string.max": "عنوان دسته‌بندی حداکثر ۱۰۰ کاراکتر می‌تواند باشد.",
    "any.required": "عنوان دسته‌بندی الزامی است.",
  }),
  description: Joi.string().trim().max(1000).empty("").messages({
    "string.max": "توضیحات حداکثر ۱۰۰۰ کاراکتر می‌تواند باشد.",
  }),
  // null (تو JSON) یعنی دسته ریشه؛ "" (تو فرم) یعنی بدون تغییر
  parent: Joi.string().hex().length(24).empty("").allow(null).messages({
    "string.hex": "شناسه دسته‌بندی والد نامعتبر است.",
    "string.length": "شناسه دسته‌بندی والد نامعتبر است.",
  }),
  image: Joi.string().uri().empty("").allow(null).messages({
    "string.uri": "آدرس تصویر نامعتبر است.",
  }),
  order: Joi.number().integer().min(0).empty("").messages({
    "number.base": "ترتیب باید عدد باشد.",
    "number.integer": "ترتیب باید عدد صحیح باشد.",
    "number.min": "ترتیب نمی‌تواند منفی باشد.",
  }),
  metaTitle: Joi.string().trim().max(60).empty("").messages({
    "string.max": "عنوان سئو حداکثر ۶۰ کاراکتر می‌تواند باشد.",
  }),
  metaDescription: Joi.string().trim().max(160).empty("").messages({
    "string.max": "توضیحات سئو حداکثر ۱۶۰ کاراکتر می‌تواند باشد.",
  }),
};

const createCategorySchema = Joi.object(categoryFields).fork(["title"], (f) =>
  f.required(),
);

const updateCategorySchema = Joi.object({
  ...categoryFields,
  isActive: Joi.boolean().empty("").messages({
    "boolean.base": "وضعیت فعال بودن باید true یا false باشد.",
  }),
})
  .min(1)
  .messages({
    "object.min": "حداقل یک فیلد برای ویرایش لازم است.",
  });

const bulkCreateCategoriesSchema = Joi.array()
  .items(createCategorySchema)
  .min(1)
  .max(100)
  .required()
  .messages({
    "array.base": "بدنه درخواست باید آرایه‌ای از دسته‌بندی‌ها باشد.",
    "array.min": "حداقل یک دسته‌بندی لازم است.",
    "array.max": "حداکثر ۱۰۰ دسته‌بندی تو هر درخواست مجاز است.",
    "any.required": "لیست دسته‌بندی‌ها الزامی است.",
  });

// parent: شناسه والد یا کلمه root برای دسته‌های سطح اول
const parentFilter = Joi.alternatives()
  .try(Joi.string().valid("root"), objectId("شناسه دسته‌بندی والد"))
  .empty("")
  .messages({
    "alternatives.match": "parent باید root یا یک شناسه معتبر باشد",
  });

const searchFilter = Joi.string().trim().max(100).empty("");

const listCategoriesQuerySchema = Joi.object({
  parent: parentFilter,
  search: searchFilter,
});

const adminListCategoriesQuerySchema = Joi.object({
  ...pagination({ defaultLimit: 20, maxLimit: 100 }),
  parent: parentFilter,
  search: searchFilter,
  isActive: booleanQuery(),
  createdFrom: dateQuery("تاریخ شروع"),
  createdTo: dateQuery("تاریخ پایان"),
  sort: Joi.string()
    .valid(...CATEGORY_SORT_KEYS)
    .empty("")
    .messages({
      "any.only": `مرتب‌سازی باید یکی از این‌ها باشد: ${CATEGORY_SORT_KEYS.join("، ")}`,
    }),
}).custom((value, helpers) => {
  if (
    value.createdFrom &&
    value.createdTo &&
    value.createdFrom > value.createdTo
  ) {
    return helpers.message("تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد");
  }
  return value;
});

module.exports = {
  createCategorySchema,
  updateCategorySchema,
  bulkCreateCategoriesSchema,
  listCategoriesQuerySchema,
  adminListCategoriesQuerySchema,
};
