const Joi = require("joi");
const {
  objectId,
  csvList,
  booleanQuery,
  dateQuery,
  pagination,
  bulkDeleteQuerySchema,
} = require("./common.validator");

const SORT_KEYS = [
  "price_asc",
  "price_desc",
  "newest",
  "oldest",
  "popular",
  "bestselling",
];

const OPTION_PARAM_PATTERN = /^options\[[a-z][a-z0-9_]*\](\[(min|max)\])?$/;

const optionParamValue = Joi.alternatives().try(
  Joi.string().trim().max(200).allow(""),
  Joi.array().items(Joi.string().trim().max(200).allow("")).max(50),
);

const listProductsQuerySchema = Joi.object({
  ...pagination({ defaultLimit: 20, maxLimit: 100 }),
  search: Joi.string().trim().max(100).empty(""),
  category: objectId("شناسه دسته‌بندی").empty(""),
  minPrice: Joi.number().min(0).empty("").messages({
    "number.base": "حداقل قیمت باید عدد باشد",
    "number.min": "حداقل قیمت نمی‌تواند منفی باشد",
  }),
  maxPrice: Joi.number().min(0).empty("").messages({
    "number.base": "حداکثر قیمت باید عدد باشد",
    "number.min": "حداکثر قیمت نمی‌تواند منفی باشد",
  }),
  inStock: booleanQuery(),
  tags: csvList(Joi.string().trim().max(50), {
    max: 10,
    label: "تگ‌ها",
  }).empty(""),
  createdFrom: dateQuery("تاریخ شروع"),
  createdTo: dateQuery("تاریخ پایان"),
  sort: Joi.string()
    .valid(...SORT_KEYS)
    .empty("")
    .messages({
      "any.only": `مرتب‌سازی باید یکی از این‌ها باشد: ${SORT_KEYS.join("، ")}`,
    }),
})
  .pattern(OPTION_PARAM_PATTERN, optionParamValue)
  .custom((value, helpers) => {
    if (
      value.minPrice != null &&
      value.maxPrice != null &&
      value.minPrice > value.maxPrice
    ) {
      return helpers.message("حداقل قیمت نمی‌تواند از حداکثر قیمت بیشتر باشد");
    }
    if (
      value.createdFrom &&
      value.createdTo &&
      value.createdFrom > value.createdTo
    ) {
      return helpers.message("تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد");
    }
    return value;
  });

const productFiltersQuerySchema = Joi.object({
  category: objectId("شناسه دسته‌بندی").empty(""),
});

const bulkDeleteProductsQuerySchema = bulkDeleteQuerySchema.keys({
  category: Joi.when("all", {
    is: Joi.boolean().valid(true).required(),
    then: objectId("شناسه دسته‌بندی").empty(""),
    otherwise: Joi.any()
      .forbidden()
      .messages({
        "any.unknown": "پارامتر category فقط همراه all=true مجاز است",
      }),
  }),
});

module.exports = {
  listProductsQuerySchema,
  productFiltersQuerySchema,
  bulkDeleteProductsQuerySchema,
};
