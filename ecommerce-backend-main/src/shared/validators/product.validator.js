const Joi = require("joi");

const OPTION_KEY_PATTERN = /^[a-z][a-z0-9_]*$/;
const MAX_OPTION_KEYS = 50;
const MAX_ARRAY_VALUES = 100;

const isPrimitive = (v) => ["string", "number", "boolean"].includes(typeof v);

// string, number, boolean or an array of them. Type conversion happens in the service
const optionValue = Joi.any()
  .custom((value, helpers) => {
    if (isPrimitive(value)) return value;
    if (
      Array.isArray(value) &&
      value.length <= MAX_ARRAY_VALUES &&
      value.every(isPrimitive)
    ) {
      return value;
    }
    return helpers.error("any.invalid");
  })
  .messages({ "any.invalid": "مقدار ویژگی {{#label}} نامعتبر است." });

const productFields = {
  title: Joi.string().trim().min(3).max(100).messages({
    "string.empty": "عنوان محصول الزامی است.",
    "string.min": "عنوان محصول باید حداقل ۳ کاراکتر باشد.",
    "string.max": "عنوان محصول حداکثر ۱۰۰ کاراکتر می‌تواند باشد.",
    "any.required": "عنوان محصول الزامی است.",
  }),
  description: Joi.string().min(10).messages({
    "string.empty": "توضیحات محصول الزامی است.",
    "string.min": "توضیحات باید حداقل ۱۰ کاراکتر باشد.",
    "any.required": "توضیحات محصول الزامی است.",
  }),
  price: Joi.number().integer().min(0).messages({
    "number.base": "قیمت باید یک عدد باشد.",
    "number.integer": "قیمت باید عدد صحیح (تومان) باشد.",
    "number.min": "قیمت نمی‌تواند منفی باشد.",
    "any.required": "قیمت محصول الزامی است.",
  }),
  stock: Joi.number().integer().min(0).messages({
    "number.base": "موجودی باید یک عدد صحیح باشد.",
    "number.integer": "موجودی باید یک عدد صحیح باشد.",
    "number.min": "موجودی نمی‌تواند منفی باشد.",
  }),
  categoryId: Joi.string().hex().length(24).messages({
    "string.hex": "شناسه دسته‌بندی نامعتبر است.",
    "string.length": "شناسه دسته‌بندی نامعتبر است.",
    "any.required": "دسته‌بندی محصول الزامی است.",
  }),
  images: Joi.array().items(Joi.string().uri()).single(),
  tags: Joi.array().items(Joi.string().trim()).single(),

  // Deep checks (required, type, allowed values) are done in the service
  options: Joi.object()
    .pattern(OPTION_KEY_PATTERN, optionValue)
    .max(MAX_OPTION_KEYS)
    .empty("")
    .messages({
      "object.base": "ویژگی‌ها باید به‌صورت آبجکت (یا رشته JSON) ارسال شوند.",
      "object.unknown":
        "کلید {{#label}} نامعتبر است (فقط حروف کوچک انگلیسی، عدد و _).",
      "object.max": `تعداد ویژگی‌ها حداکثر ${MAX_OPTION_KEYS} عدد می‌تواند باشد.`,
    }),

  // SEO
  metaTitle: Joi.string().max(60).empty("").messages({
    "string.max": "عنوان سئو حداکثر ۶۰ کاراکتر می‌تواند باشد.",
  }),
  metaDescription: Joi.string().max(160).empty("").messages({
    "string.max": "توضیحات سئو حداکثر ۱۶۰ کاراکتر می‌تواند باشد.",
  }),
  canonicalUrl: Joi.string().uri().empty(""),
};

// Create: four required fields and stock defaults to 0
const createProductSchema = Joi.object(productFields)
  .fork(["title", "description", "price", "categoryId"], (field) =>
    field.required(),
  )
  .fork(["stock"], (field) => field.default(0));

// Update: everything optional and no defaults, so unsent fields stay unchanged
const updateProductSchema = Joi.object(productFields).min(1).messages({
  "object.min": "حداقل یک فیلد برای ویرایش لازم است.",
});

// Bulk create takes JSON only because the body is an array
const bulkCreateProductsSchema = Joi.array()
  .items(createProductSchema)
  .min(1)
  .max(100)
  .required()
  .messages({
    "array.base": "بدنه درخواست باید آرایه‌ای از محصولات باشد.",
    "array.min": "حداقل یک محصول لازم است.",
    "array.max": "حداکثر ۱۰۰ محصول تو هر درخواست مجاز است.",
    "any.required": "لیست محصولات الزامی است.",
  });

module.exports = {
  createProductSchema,
  updateProductSchema,
  bulkCreateProductsSchema,
};
