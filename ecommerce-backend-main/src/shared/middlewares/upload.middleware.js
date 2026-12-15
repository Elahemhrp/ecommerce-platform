const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const ApiResponse = require("../utils/apiResponse");

const UPLOAD_ROOT = path.join(process.cwd(), "uploads");
const PRODUCT_DIR = path.join(UPLOAD_ROOT, "products");
const MAX_BYTES = 5 * 1024 * 1024;
const EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

fs.mkdirSync(PRODUCT_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, PRODUCT_DIR),
  // نام فایل کاملاً تصادفی است؛ نام اصلی کاربر هرگز روی دیسک استفاده نمی‌شود.
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${EXT[file.mimetype]}`),
});

const uploader = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!EXT[file.mimetype]) {
      const err = new Error("فقط تصاویر JPG، PNG، WEBP و GIF مجاز است.");
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

/** فیلد فرم باید image باشد. خطاهای multer به پاسخ استاندارد API تبدیل می‌شوند. */
const uploadProductImage = (req, res, next) => {
  uploader.single("image")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const tooBig = err.code === "LIMIT_FILE_SIZE";
      return ApiResponse.error(
        res,
        tooBig ? 413 : 400,
        tooBig ? "حجم تصویر نباید بیشتر از ۵ مگابایت باشد." : "فایل ارسال‌شده معتبر نیست.",
      );
    }
    if (err.status === 400) return ApiResponse.error(res, 400, err.message);
    return next(err);
  });
};

module.exports = { uploadProductImage, UPLOAD_ROOT, MAX_BYTES };
