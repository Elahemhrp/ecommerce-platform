const Joi = require("joi");
const { normalizePhone } = require("../utils/phone.util");

const locationSchema = Joi.object({
  longitude: Joi.number().min(-180).max(180).required().messages({
    "any.required": "طول جغرافیایی الزامی است.",
    "number.base": "طول جغرافیایی باید عدد باشد.",
  }),
  latitude: Joi.number().min(-90).max(90).required().messages({
    "any.required": "عرض جغرافیایی الزامی است.",
    "number.base": "عرض جغرافیایی باید عدد باشد.",
  }),
  address: Joi.string().max(500).empty(""),
  city: Joi.string().max(100).empty(""),
  province: Joi.string().max(100).empty(""),
  postalCode: Joi.string()
    .pattern(/^\d{10}$/)
    .empty("")
    .messages({
      "string.pattern.base": "کد پستی باید ۱۰ رقم باشد.",
    }),
});

const MAX_ADDRESSES = 10;

const savedAddressSchema = Joi.object({
  id: Joi.string().trim().min(1).max(40).required().messages({
    "any.required": "شناسه‌ی آدرس الزامی است.",
    "string.empty": "شناسه‌ی آدرس الزامی است.",
  }),
  title: Joi.string().trim().max(60).allow("").default(""),
  recipient: Joi.string().trim().max(101).allow("").default(""),
  phone: Joi.string()
    .trim()
    .allow("")
    .default("")
    .custom((value, helpers) => {
      if (value === "") return value;
      const normalized = normalizePhone(value);
      if (!normalized) return helpers.error("phone.invalid");
      return normalized;
    })
    .messages({ "phone.invalid": "شماره تماس گیرنده معتبر نیست." }),
  province: Joi.string().trim().max(100).allow("").default(""),
  city: Joi.string().trim().max(100).allow("").default(""),
  address: Joi.string().trim().min(1).max(500).required().messages({
    "any.required": "آدرس کامل الزامی است.",
    "string.empty": "آدرس کامل الزامی است.",
  }),
  postalCode: Joi.string()
    .trim()
    .pattern(/^\d{10}$/)
    .allow("")
    .default("")
    .messages({ "string.pattern.base": "کد پستی باید ۱۰ رقم باشد." }),
  latitude: Joi.number().min(-90).max(90),
  longitude: Joi.number().min(-180).max(180),
  isDefault: Joi.boolean().default(false),
});

// کل لیست آدرس‌ها یک‌جا جایگزین می‌شود (همان منطق دفترچه آدرس در فرانت)
const addressBookSchema = Joi.object({
  addresses: Joi.array()
    .items(savedAddressSchema)
    .max(MAX_ADDRESSES)
    .required()
    .messages({
      "array.max": `حداکثر ${MAX_ADDRESSES} آدرس می‌توانید ذخیره کنید.`,
      "any.required": "لیست آدرس‌ها الزامی است.",
      "array.base": "لیست آدرس‌ها نامعتبر است.",
    }),
});

module.exports = { locationSchema, addressBookSchema, MAX_ADDRESSES };
