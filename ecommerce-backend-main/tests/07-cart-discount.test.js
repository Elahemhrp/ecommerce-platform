const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const CategoryModel = require("../src/modules/category/category.model");
const ProductModel = require("../src/modules/product/product.model");
const DiscountModel = require("../src/modules/discount/discount.model");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۷. تست جامع سبد خرید (Cart) و کدهای تخفیف (Discount)", () => {
  let adminToken;
  let userToken;
  let laptopProduct;
  let mouseProduct;
  let createdDiscount;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      DiscountModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    const admin = await UserModel.create({
      phoneNumber: "09127000001",
      password: "adminPassword123",
      firstName: "مدیر",
      lastName: "فروش",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    const user = await UserModel.create({
      phoneNumber: "09127000002",
      password: "userPassword123",
      firstName: "خریدار",
      lastName: "تست",
      role: "user",
    });
    userToken = signToken(user._id);

    const cat = await CategoryModel.create({
      title: "کامپیوتر و تجهیزات",
      slug: "computer-gear",
    });

    laptopProduct = await ProductModel.create({
      title: "لپ‌تاپ ایسوس",
      slug: "asus-laptop",
      description: "لپ‌تاپ مخصوص کارهای سنگین و مهندسی",
      price: 450000000,
      stock: 5,
      categoryId: cat._id,
    });

    mouseProduct = await ProductModel.create({
      title: "ماوس بی‌سیم لاجیتک",
      slug: "logitech-mouse",
      description: "ماوس ارگونومیک و دقیق",
      price: 24500000,
      stock: 10,
      categoryId: cat._id,
    });
  });

  after(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      DiscountModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  describe("POST & GET /api/discounts", () => {
    it("باید از ساخت کد تخفیف درصدی بالای ۱۰۰٪ یا تاریخ گذشته جلوگیری کند (400)", async () => {
      const res = await request(app)
        .post("/api/discounts")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          code: "INVALID150",
          type: "percentage",
          value: 150,
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        });

      assert.equal(res.statusCode, 400);
    });

    it("باید کد تخفیف درصدی با سقف (maxDiscount) را با موفقیت بسازد (201)", async () => {
      const res = await request(app)
        .post("/api/discounts")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          code: "off10",
          type: "percentage",
          value: 10,
          maxDiscount: 3000000,
          minOrderAmount: 10000000,
          maxUses: 100,
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        });

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.data.code, "OFF10");
      createdDiscount = res.body.data;
    });

    it("باید لیست کدهای تخفیف را در پنل ادمین برگرداند و امکان غیرفعال/فعال کردن (toggle) داشته باشد", async () => {
      const listRes = await request(app)
        .get("/api/discounts?type=percentage")
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(listRes.statusCode, 200);
      assert.equal(listRes.body.data.length, 1);

      const toggle1 = await request(app)
        .patch(`/api/discounts/${createdDiscount._id}/toggle`)
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(toggle1.statusCode, 200);
      assert.equal(toggle1.body.data.isActive, false);

      const toggle2 = await request(app)
        .patch(`/api/discounts/${createdDiscount._id}/toggle`)
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(toggle2.statusCode, 200);
      assert.equal(toggle2.body.data.isActive, true);
    });
  });

  describe("Cart Operations & Discount Application", () => {
    it("باید محصولات را به سبد خرید (POST /api/cart) اضافه کند و جمع کل را محاسبه نماید", async () => {
      const add1 = await request(app)
        .post("/api/cart")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          productId: laptopProduct._id.toString(),
          quantity: 1,
        });
      assert.equal(add1.statusCode, 200);

      const add2 = await request(app)
        .post("/api/cart")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          productId: mouseProduct._id.toString(),
          quantity: 2,
        });
      assert.equal(add2.statusCode, 200);
      assert.equal(add2.body.data.items.length, 2);
      // 450,000,000 + (2 * 24,500,000) = 499,000,000
      assert.equal(add2.body.data.totalAmount, 499000000);
      assert.equal(add2.body.data.finalAmount, 499000000);
    });

    it("باید پیش‌نمایش کد تخفیف (/api/discounts/validate) و اعمال آن روی سبد (POST /api/cart/discount) سقف ۳ میلیون را رعایت کند", async () => {
      const previewRes = await request(app)
        .post("/api/discounts/validate")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ code: "off10" });

      assert.equal(previewRes.statusCode, 200);
      assert.equal(previewRes.body.data.discountAmount, 3000000);
      assert.equal(previewRes.body.data.finalAmount, 496000000);

      const applyRes = await request(app)
        .post("/api/cart/discount")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ code: "OFF10" });

      assert.equal(applyRes.statusCode, 200);
      assert.equal(applyRes.body.data.discount.code, "OFF10");
      assert.equal(applyRes.body.data.discount.discountAmount, 3000000);
      assert.equal(applyRes.body.data.finalAmount, 496000000);
    });

    it("باید حذف کد تخفیف از سبد خرید (DELETE /api/cart/discount) مبلغ نهایی را به حالت اول برگرداند", async () => {
      const remDiscount = await request(app)
        .delete("/api/cart/discount")
        .set("Authorization", `Bearer ${userToken}`);

      assert.equal(remDiscount.statusCode, 200);
      assert.equal(remDiscount.body.data.discount, null);
      assert.equal(remDiscount.body.data.finalAmount, 499000000);
    });

    it("باید تغییر تعداد با PUT /api/cart/:productId، حذف آیتم و خالی کردن سبد کار کند", async () => {
      const updRes = await request(app)
        .put(`/api/cart/${mouseProduct._id}`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ quantity: 1 });

      assert.equal(updRes.statusCode, 200);
      // 450,000,000 + 24,500,000 = 474,500,000
      assert.equal(updRes.body.data.totalAmount, 474500000);

      const remItem = await request(app)
        .delete(`/api/cart/${mouseProduct._id}`)
        .set("Authorization", `Bearer ${userToken}`);
      assert.equal(remItem.statusCode, 200);
      assert.equal(remItem.body.data.items.length, 1);
      assert.equal(remItem.body.data.totalAmount, 450000000);

      const clearRes = await request(app)
        .delete("/api/cart")
        .set("Authorization", `Bearer ${userToken}`);
      assert.equal(clearRes.statusCode, 204);

      const checkEmpty = await request(app)
        .get("/api/cart")
        .set("Authorization", `Bearer ${userToken}`);
      assert.equal(checkEmpty.body.data.items.length, 0);
    });

    it("باید افزودن محصول به سبد، تعامل add_to_cart با وزن 3 ثبت کند", async () => {
      const InteractionModel = require("../src/modules/interaction/interaction.model");

      const user = await UserModel.create({
        phoneNumber: `09${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`,
        role: "user",
      });
      const product = await ProductModel.create({
        title: "تست add_to_cart",
        slug: `add-to-cart-${Date.now()}`,
        description: "توضیحات کافی برای تست افزودن به سبد",
        price: 1000000,
        stock: 5,
        categoryId: new mongoose.Types.ObjectId(),
      });

      const res = await request(app)
        .post("/api/cart")
        .set("Authorization", `Bearer ${signToken(user._id)}`)
        .send({ productId: product._id.toString(), quantity: 1 });
      assert.equal(res.statusCode, 200);

      const interaction = await waitFor(() =>
        InteractionModel.findOne({
          userId: user._id,
          productId: product._id,
          action: "add_to_cart",
        }),
      );
      assert.equal(interaction.weight, 3);
    });

  });
});
