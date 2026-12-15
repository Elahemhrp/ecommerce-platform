const Joi = require("joi");
const {
  objectId,
  booleanQuery,
  dateQuery,
  pagination,
  bulkDeleteQuerySchema,
} = require("./common.validator");

const REVIEW_STATUSES = ["pending", "approved", "rejected"];
const REVIEW_SORT_KEYS = ["newest", "oldest", "rating_desc", "rating_asc"];

const ratingValue = Joi.number().integer().min(1).max(5).messages({
  "number.base": "امتیاز باید عدد باشد.",
  "number.integer": "امتیاز باید عدد صحیح باشد.",
  "number.min": "امتیاز باید بین ۱ تا ۵ باشد.",
  "number.max": "امتیاز باید بین ۱ تا ۵ باشد.",
});

const statusValue = Joi.string()
  .valid(...REVIEW_STATUSES)
  .messages({
    "any.only": `وضعیت باید یکی از این‌ها باشد: ${REVIEW_STATUSES.join("، ")}`,
  });

const sortValue = Joi.string()
  .valid(...REVIEW_SORT_KEYS)
  .empty("")
  .messages({
    "any.only": `مرتب‌سازی باید یکی از این‌ها باشد: ${REVIEW_SORT_KEYS.join("، ")}`,
  });

const createReviewSchema = Joi.object({
  productId: objectId("شناسه محصول")
    .required()
    .messages({ "any.required": "شناسه محصول الزامی است." }),
  rating: ratingValue
    .required()
    .messages({ "any.required": "امتیاز الزامی است." }),
  comment: Joi.string().trim().min(2).max(2000).required().messages({
    "string.empty": "متن نظر الزامی است.",
    "string.min": "متن نظر باید حداقل ۲ کاراکتر باشد.",
    "string.max": "متن نظر حداکثر ۲۰۰۰ کاراکتر می‌تواند باشد.",
    "any.required": "متن نظر الزامی است.",
  }),
});

const updateReviewStatusSchema = Joi.object({
  status: statusValue
    .required()
    .messages({ "any.required": "وضعیت الزامی است." }),
});

const productReviewsQuerySchema = Joi.object({
  ...pagination({ defaultLimit: 10, maxLimit: 50 }),
  rating: ratingValue.empty(""),
  verified: booleanQuery(),
  sort: sortValue,
});

const myReviewsQuerySchema = Joi.object({
  ...pagination({ defaultLimit: 10, maxLimit: 50 }),
  status: statusValue.empty(""),
});

const adminListReviewsQuerySchema = Joi.object({
  ...pagination({ defaultLimit: 20, maxLimit: 100 }),
  status: statusValue.empty(""),
  productId: objectId("شناسه محصول").empty(""),
  userId: objectId("شناسه کاربر").empty(""),
  minRating: ratingValue.empty(""),
  maxRating: ratingValue.empty(""),
  verified: booleanQuery(),
  search: Joi.string().trim().max(100).empty(""),
  createdFrom: dateQuery("تاریخ شروع"),
  createdTo: dateQuery("تاریخ پایان"),
  sort: sortValue,
}).custom((value, helpers) => {
  if (
    value.minRating != null &&
    value.maxRating != null &&
    value.minRating > value.maxRating
  ) {
    return helpers.message(
      "حداقل امتیاز نمی‌تواند از حداکثر امتیاز بیشتر باشد",
    );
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

const onlyWithAll = (label, schema) =>
  Joi.when("all", {
    is: Joi.boolean().valid(true).required(),
    then: schema,
    otherwise: Joi.any()
      .forbidden()
      .messages({
        "any.unknown": `پارامتر ${label} فقط همراه all=true مجاز است`,
      }),
  });

const bulkDeleteReviewsQuerySchema = bulkDeleteQuerySchema.keys({
  status: onlyWithAll("status", statusValue.empty("")),
  productId: onlyWithAll("productId", objectId("شناسه محصول").empty("")),
});

module.exports = {
  createReviewSchema,
  updateReviewStatusSchema,
  productReviewsQuerySchema,
  myReviewsQuerySchema,
  adminListReviewsQuerySchema,
  bulkDeleteReviewsQuerySchema,
};
