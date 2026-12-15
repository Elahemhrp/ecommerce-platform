const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const CategoryModel = require("../src/modules/category/category.model");
const ProductModel = require("../src/modules/product/product.model");
const InteractionModel = require("../src/modules/interaction/interaction.model");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۱۰. تست جامع موتور پیشنهاددهنده (Recommendation)، سئو (SEO) و سلامت سرور", () => {
  let newUserToken;
  let activeUser;
  let activeUserToken;
  let catLaptop;
  let prod1;
  let prod2;
  let prodOut;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      InteractionModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    const newUser = await UserModel.create({
      phoneNumber: "09120000011",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "تازه",
      role: "user",
    });
    newUserToken = signToken(newUser._id);

    activeUser = await UserModel.create({
      phoneNumber: "09120000022",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "فعال",
      role: "user",
    });
    activeUserToken = signToken(activeUser._id);

    catLaptop = await CategoryModel.create({
      title: "لپ‌تاپ و اولترابوک",
      slug: "laptops-ultrabooks",
      isActive: true,
    });

    prod1 = await ProductModel.create({
      title: "مک‌بوک ایر M3",
      slug: "macbook-air-m3",
      description: "لپ‌تاپ فوق سبک اپل با تراشه M3",
      price: 65000000,
      stock: 5,
      purchaseCount: 20,
      tags: ["apple", "laptop", "ultrabook"],
      categoryId: catLaptop._id,
    });

    prod2 = await ProductModel.create({
      title: "مک‌بوک پرو M3 Pro",
      slug: "macbook-pro-m3",
      description: "لپ‌تاپ حرفه‌ای اپل مخصوص برنامه‌نویسی و طراحی",
      price: 95000000,
      stock: 3,
      purchaseCount: 10,
      tags: ["apple", "laptop", "pro"],
      categoryId: catLaptop._id,
    });

    // محصول ناموجود (نباید در پیشنهادات یا سایت‌مپ بیاید)
    prodOut = await ProductModel.create({
      title: "لپ‌تاپ قدیمی ناموجود",
      slug: "old-out-of-stock-laptop",
      description: "این محصول موجودی ندارد",
      price: 30000000,
      stock: 0,
      categoryId: catLaptop._id,
    });

    // ثبت تعامل برای activeUser روی prod1 تا موتور Content-Based محصول مشابه (prod2) را به او پیشنهاد دهد
    await InteractionModel.create({
      userId: activeUser._id,
      productId: prod1._id,
      action: "wishlist",
      weight: 4,
    });
  });

  after(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      InteractionModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  // =========================================================================
  // بخش اول: سلامت سرور و ماژول سئو (Health, Sitemap.xml & Robots.txt)
  // =========================================================================
  describe("Health Check & SEO Module", () => {
    it("باید در GET /api/health وضعیت سلامت سرور را 200 برگرداند", async () => {
      const res = await request(app).get("/api/health");
      assert.equal(res.statusCode, 200);
      assert.equal(res.body.status, "success");
    });

    it("باید فایل /robots.txt را با فرمت text/plain و لینک Sitemap برگرداند", async () => {
      const res = await request(app).get("/robots.txt");
      assert.equal(res.statusCode, 200);
      assert.ok(res.headers["content-type"].includes("text/plain"));
      assert.ok(res.text.includes("Disallow: /api/"));
      assert.ok(res.text.includes("Sitemap:"));
    });

    it("باید /sitemap.xml را تولید و کش کند و فقط محصولات موجود (stock > 0) را در آن قرار دهد", async () => {
      const res = await request(app).get("/sitemap.xml");
      assert.equal(res.statusCode, 200);
      assert.ok(res.headers["content-type"].includes("application/xml"));
      assert.ok(res.text.includes(prod1.slug));
      assert.ok(res.text.includes(catLaptop.slug));
      // محصول ناموجود نباید در سایت‌مپ باشد
      assert.equal(res.text.includes(prodOut.slug), false);
    });
  });

  // =========================================================================
  // بخش دوم: موتور پیشنهاددهنده (Recommendation Engine)
  // =========================================================================
  describe("Recommendation Module (Cold Start, Hybrid & Cooldown)", () => {
    it("باید برای کاربر بدون سابقه تعامل، حالت Cold Start (پرفروش‌ترین‌های موجود) را برگرداند", async () => {
      const res = await request(app)
        .get("/api/recommendations/my-recommendations")
        .set("Authorization", `Bearer ${newUserToken}`);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.meta.isColdStart, true);
      assert.equal(res.body.data.length, 2); // فقط prod1 و prod2 که موجودند
      assert.equal(res.body.data[0]._id, prod1._id.toString()); // پرفروش‌تر اول است
    });

    it("باید برای کاربر دارای تعامل، محصولات مشابه موجود را پیشنهاد دهد (isColdStart: false)", async () => {
      const res = await request(app)
        .get("/api/recommendations/my-recommendations")
        .set("Authorization", `Bearer ${activeUserToken}`);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.meta.isColdStart, false);
      assert.equal(res.body.data.length, 1);
      // چون prod1 را دیده، باید prod2 (هم‌دسته و هم‌تگ) به او پیشنهاد شود
      assert.equal(res.body.data[0]._id, prod2._id.toString());
    });

    it("باید در POST /api/recommendations/refresh پیشنهادات را بازمحاسبه کند و در درخواست تکراری زیر ۶۰ ثانیه خطای 429 بدهد", async () => {
      const firstRefresh = await request(app)
        .post("/api/recommendations/refresh")
        .set("Authorization", `Bearer ${activeUserToken}`);
      assert.equal(firstRefresh.statusCode, 200);

      const secondRefresh = await request(app)
        .post("/api/recommendations/refresh")
        .set("Authorization", `Bearer ${activeUserToken}`);
      assert.equal(secondRefresh.statusCode, 429);
    });
  });
});
