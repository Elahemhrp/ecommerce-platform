const dotenv = require("dotenv");
dotenv.config();

module.exports = {
  PORT: process.env.PORT || 3000,
  MONGO_URI: process.env.MONGO_URI,
  REDIS_URL: process.env.REDIS_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  NODE_ENV: process.env.NODE_ENV || "development",
  MYSQL_HOST: process.env.MYSQL_HOST || "localhost",
  MYSQL_USER: process.env.MYSQL_USER || "root",
  MYSQL_PASS: process.env.MYSQL_PASS || "",
  MYSQL_DB: process.env.MYSQL_DB || "ecommerce_db",
  KAVENEGAR_API_KEY: process.env.KAVENEGAR_API_KEY,
  PAYMENT_MERCHANT_ID: process.env.PAYMENT_MERCHANT_ID,
  PAYMENT_CALLBACK_URL: process.env.PAYMENT_CALLBACK_URL,
  // آدرس عمومی «سایت» (فرانت کاربر)، مثلا https://zarinshop.ir ؛ در sitemap و robots استفاده می‌شود.
  // اگر خالی باشد BASE_URL (آدرس API) و بعد آدرس همین درخواست استفاده می‌شود.
  SITE_URL: process.env.SITE_URL,
  BASE_URL: process.env.BASE_URL,
  // موتور جستجوی Meilisearch (اختیاری). اگر MEILI_URL خالی باشد، جستجو با MongoDB انجام می‌شود.
  MEILI_URL: process.env.MEILI_URL,
  MEILI_MASTER_KEY: process.env.MEILI_MASTER_KEY,
  MEILI_INDEX: process.env.MEILI_INDEX || "products",
};