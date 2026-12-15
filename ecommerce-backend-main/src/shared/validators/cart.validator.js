const Joi = require("joi");

const MAX_QUANTITY = 100; // سقف تعداد هر آیتم، در صورت نیاز تغییرش بده

const addToCartSchema = Joi.object({
  productId: Joi.string().hex().length(24).required().messages({
    "string.hex": "شناسه محصول نامعتبر است.",
    "string.length": "شناسه محصول نامعتبر است.",
    "any.required": "شناسه محصول الزامی است.",
  }),
  quantity: Joi.number()
    .integer()
    .min(1)
    .max(MAX_QUANTITY)
    .empty("")
    .default(1)
    .messages({
      "number.base": "تعداد باید عدد باشد.",
      "number.integer": "تعداد باید عدد صحیح باشد.",
      "number.min": "تعداد باید حداقل ۱ باشد.",
      "number.max": `تعداد هر محصول حداکثر ${MAX_QUANTITY} عدد می‌تواند باشد.`,
    }),
});

const updateCartItemSchema = Joi.object({
  quantity: Joi.number()
    .integer()
    .min(1)
    .max(MAX_QUANTITY)
    .required()
    .messages({
      "number.base": "تعداد باید عدد باشد.",
      "number.integer": "تعداد باید عدد صحیح باشد.",
      "number.min":
        "تعداد باید حداقل ۱ باشد (برای حذف از DELETE استفاده کنید).",
      "number.max": `تعداد هر محصول حداکثر ${MAX_QUANTITY} عدد می‌تواند باشد.`,
      "any.required": "تعداد الزامی است.",
    }),
});

const applyDiscountSchema = Joi.object({
  code: Joi.string().trim().max(50).required().messages({
    "string.empty": "کد تخفیف الزامی است.",
    "any.required": "کد تخفیف الزامی است.",
  }),
});

module.exports = { addToCartSchema, updateCartItemSchema, applyDiscountSchema };
