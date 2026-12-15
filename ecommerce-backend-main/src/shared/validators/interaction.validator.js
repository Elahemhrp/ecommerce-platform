const Joi = require("joi");

// فقط این رفتارها از کلاینت قبول می‌شن؛ add_to_cart و purchase را سرور ثبت می‌کند
const CLIENT_ACTIONS = ["view", "click", "wishlist"];

const addInteractionSchema = Joi.object({
  productId: Joi.string().hex().length(24).required().messages({
    "string.hex": "شناسه محصول نامعتبر است.",
    "string.length": "شناسه محصول نامعتبر است.",
    "any.required": "شناسه محصول الزامی است.",
  }),
  action: Joi.string()
    .valid(...CLIENT_ACTIONS)
    .required()
    .messages({
      "any.only": `نوع تعامل باید یکی از ${CLIENT_ACTIONS.join("، ")} باشد.`,
      "any.required": "نوع تعامل الزامی است.",
    }),
  timeSpent: Joi.number().integer().min(0).max(86400).empty(""),
  sessionId: Joi.string().max(100).empty(""),
});

module.exports = { addInteractionSchema };
