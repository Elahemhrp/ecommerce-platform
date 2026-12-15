const createError = require("http-errors");

const JOI_OPTIONS = {
  body: { abortEarly: false },
  params: { abortEarly: false },
  query: { abortEarly: false, allowUnknown: true, stripUnknown: true },
};

// req.query تو Express 5 فقط getter است، پس روی خود req تعریفش می‌کنیم
const assignValidated = (req, property, value) => {
  if (property === "query") {
    Object.defineProperty(req, "query", {
      value,
      writable: true,
      configurable: true,
      enumerable: true,
    });
    return;
  }
  req[property] = value;
};

// For an array body the message starts with the row number
const rowPrefix = (detail, input) =>
  Array.isArray(input) && typeof detail.path[0] === "number"
    ? `ردیف ${detail.path[0] + 1}: `
    : "";

const validate = (schema, property = "body") => {
  const options = JOI_OPTIONS[property] || JOI_OPTIONS.body;

  return (req, res, next) => {
    const input = property === "body" ? (req.body ?? {}) : req[property];
    const { error, value } = schema.validate(input, options);

    if (error) {
      const messages = error.details
        .map((d) => `${rowPrefix(d, input)}${d.message}`)
        .join(" | ");
      return next(createError.BadRequest(messages));
    }

    assignValidated(req, property, value);
    next();
  };
};

module.exports = validate;
