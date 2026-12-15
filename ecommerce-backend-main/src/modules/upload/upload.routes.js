const { Router } = require("express");
const uploadController = require("./upload.controller");
const { verifyToken } = require("../../shared/middlewares/auth.middleware");
const { checkRole } = require("../../shared/middlewares/role.middleware");
const { uploadProductImage } = require("../../shared/middlewares/upload.middleware");

const router = Router();

// فقط ادمین: آپلود تصویر محصول (multipart/form-data، فیلد image، حداکثر ۵ مگابایت)
router.post(
  "/product-image",
  verifyToken,
  checkRole("admin"),
  uploadProductImage,
  uploadController.productImage,
);

module.exports = router;
