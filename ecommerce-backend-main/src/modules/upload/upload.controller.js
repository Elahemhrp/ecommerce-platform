const fs = require("fs/promises");
const ApiResponse = require("../../shared/utils/apiResponse");
const env = require("../../config/env");

// نوع MIME را کلاینت اعلام می‌کند و قابل جعل است؛ پس بایت‌های ابتدای فایل هم بررسی می‌شود.
const looksLikeImage = (b) =>
  (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || // JPEG
  b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) || // PNG
  b.subarray(0, 4).toString("ascii") === "GIF8" || // GIF
  (b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP"); // WEBP

// منطق مشترک آپلود: بررسی محتوای فایل و ساخت آدرس نهایی در پوشهٔ مربوطه
const handleImageUpload = (folder) => async (req, res, next) => {
  try {
    if (!req.file) {
      return ApiResponse.error(res, 400, "فایل تصویر ارسال نشده است (نام فیلد: image).");
    }

    const handle = await fs.open(req.file.path, "r");
    const head = Buffer.alloc(12);
    try {
      await handle.read(head, 0, 12, 0);
    } finally {
      await handle.close();
    }
    if (!looksLikeImage(head)) {
      await fs.unlink(req.file.path).catch(() => {});
      return ApiResponse.error(res, 400, "محتوای فایل یک تصویر معتبر نیست.");
    }

    const base = (env.BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/+$/, "");
    return ApiResponse.created(res, "تصویر با موفقیت آپلود شد", {
      url: `${base}/uploads/${folder}/${req.file.filename}`,
      filename: req.file.filename,
      size: req.file.size,
    });
  } catch (err) {
    next(err);
  }
};

class UploadController {
  productImage = handleImageUpload("products");
  categoryImage = handleImageUpload("categories");
}

module.exports = new UploadController();
