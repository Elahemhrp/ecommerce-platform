const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const CategoryModel = require("../src/modules/category/category.model");
const OptionModel = require("../src/modules/option/option.model");
const ProductModel = require("../src/modules/product/product.model");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۵. تست جامع ماژول محصولات (Product Module)", () => {
  let adminToken;
  let userToken;
  let digitalCat;
  let mobileCat;
  let mainProduct;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      OptionModel.deleteMany({}),
      ProductModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    const admin = await UserModel.create({
      phoneNumber: "09125000001",
      password: "adminPassword123",
      firstName: "مدیر",
      lastName: "محصولات",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    const user = await UserModel.create({
      phoneNumber: "09125000002",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "عادی",
      role: "user",
    });
    userToken = signToken(user._id);

    digitalCat = await CategoryModel.create({
      title: "کالای دیجیتال",
      slug: "digital-goods",
      order: 1,
    });
    mobileCat = await CategoryModel.create({
      title: "گوشی موبایل",
      slug: "mobile-phones",
      parent: digitalCat._id,
      order: 1,
    });

    await OptionModel.create([
      {
        title: "برند",
        key: "brand",
        type: "string",
        required: true,
        isFilterable: true,
        category: digitalCat._id,
      },
      {
        title: "حافظه رم",
        key: "ram",
        type: "number",
        min: 2,
        max: 64,
        required: true,
        isFilterable: true,
        category: mobileCat._id,
      },
      {
        title: "رنگ",
        key: "color",
        type: "select",
        values: ["مشکی", "سفید", "آبی"],
        required: false,
        isFilterable: true,
        category: mobileCat._id,
      },
    ]);
  });

  after(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      OptionModel.deleteMany({}),
      ProductModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  describe("POST /api/products", () => {
    it("باید بدون توکن 401 و برای کاربر عادی 403 برگرداند", async () => {
      const noAuth = await request(app).post("/api/products").send({});
      assert.equal(noAuth.statusCode, 401);

      const forbidden = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${userToken}`)
        .send({});
      assert.equal(forbidden.statusCode, 403);
    });

    it("باید وقتی ویژگی اجباری (مثل brand که از والد به ارث رسیده) ارسال نشده خطای 400 بدهد", async () => {
      const res = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "گوشی بدون برند",
          description: "توضیحات کامل برای گوشی تست بدون برند",
          price: 25000000,
          stock: 10,
          categoryId: mobileCat._id.toString(),
          options: { ram: 8 },
        });

      assert.equal(res.statusCode, 400);
    });

    it("باید وقتی مقدار ویژگی خارج از بازه مجاز (min/max) یا خارج از لیست select است خطای 400 بدهد", async () => {
      const badRam = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "گوشی رم بالا",
          description: "توضیحات کامل برای گوشی تست",
          price: 25000000,
          stock: 10,
          categoryId: mobileCat._id.toString(),
          options: { brand: "Samsung", ram: 128 },
        });
      assert.equal(badRam.statusCode, 400);

      const badColor = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "گوشی رنگ نامعتبر",
          description: "توضیحات کامل برای گوشی تست",
          price: 25000000,
          stock: 10,
          categoryId: mobileCat._id.toString(),
          options: { brand: "Samsung", ram: 8, color: "قرمز" },
        });
      assert.equal(badColor.statusCode, 400);
    });

    it("باید محصول معتبر را با موفقیت بسازد و اسلاگ تولید کند (201)", async () => {
      const res = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "گوشی سامسونگ گلکسی S24 اولترا",
          description:
            "پرچمدار جدید سامسونگ با قلم S-Pen و دوربین ۲۰۰ مگاپیکسل",
          price: 65000000,
          stock: 15,
          categoryId: mobileCat._id.toString(),
          images: ["https://example.com/s24.jpg"],
          options: {
            brand: "Samsung",
            ram: 12,
            color: "مشکی",
          },
        });

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.slug);
      assert.equal(res.body.data.options.brand, "Samsung");
      assert.equal(res.body.data.options.ram, 12);
      mainProduct = res.body.data;
    });
  });

  describe("POST /api/products/bulk", () => {
    it("باید چندین محصول را به صورت یکجا با موفقیت ایجاد کند (201)", async () => {
      const res = await request(app)
        .post("/api/products/bulk")
        .set("Authorization", `Bearer ${adminToken}`)
        .send([
          {
            title: "آیفون ۱۵ پرو مکس",
            description: "گوشی اپل با بدنه تیتانیومی و تراشه A17 Pro",
            price: 75000000,
            stock: 8,
            categoryId: mobileCat._id.toString(),
            options: { brand: "Apple", ram: 8, color: "سفید" },
          },
          {
            title: "شیائومی ۱۴ اولترا",
            description: "گوشی شیائومی با لنز لایکا و شارژ فوق سریع",
            price: 55000000,
            stock: 0,
            categoryId: mobileCat._id.toString(),
            options: { brand: "Xiaomi", ram: 16, color: "آبی" },
          },
        ]);

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.data.length, 2);
    });
  });

  describe("GET /api/products (Filters, Search & Details)", () => {
    it("باید فیلتر قیمت، موجودی (inStock) و دسته‌بندی را به درستی اعمال کند", async () => {
      const res = await request(app).get(
        `/api/products?category=${mobileCat._id}&inStock=true&minPrice=60000000&maxPrice=70000000`,
      );

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.length, 1);
      assert.equal(res.body.data[0].title, "گوشی سامسونگ گلکسی S24 اولترا");
    });

    it("باید جزئیات محصول را هم با ID و هم با Slug برگرداند (200)", async () => {
      const byId = await request(app).get(`/api/products/${mainProduct._id}`);
      assert.equal(byId.statusCode, 200);
      assert.equal(byId.body.data._id, mainProduct._id);

      const bySlug = await request(app).get(
        `/api/products/slug/${encodeURIComponent(mainProduct.slug)}`,
      );
      assert.equal(bySlug.statusCode, 200);
      assert.equal(bySlug.body.data._id, mainProduct._id);
    });
  });

  describe("PUT /api/products/:id", () => {
    it("باید قیمت، موجودی و ویژگی‌های محصول را با موفقیت آپدیت کند و کش را پاک کند (200)", async () => {
      const res = await request(app)
        .put(`/api/products/${mainProduct._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          price: 64000000,
          stock: 20,
          options: {
            brand: "Samsung",
            ram: 16,
            color: "مشکی",
          },
        });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.price, 64000000);
      assert.equal(res.body.data.stock, 20);
      assert.equal(res.body.data.options.ram, 16);
    });
  });

  describe("DELETE /api/products/:id & DELETE /api/products/bulk", () => {
    it("باید یک محصول را به صورت تکی حذف کند (204)", async () => {
      const xiaomi = await ProductModel.findOne({ title: /شیائومی/ });

    it("باید با حذف محصول، نظرها و تعامل‌های همان محصول هم پاک شوند (204)", async () => {
      const ReviewModel = require("../src/modules/review/review.model");
      const InteractionModel = require("../src/modules/interaction/interaction.model");

      const userId = new mongoose.Types.ObjectId();
      const product = await ProductModel.create({
        title: "محصول مستقل تست حذف",
        slug: `isolated-delete-${Date.now()}`,
        description: "توضیحات محصول مستقل برای تست حذف",
        price: 15000000,
        stock: 5,
        categoryId: mobileCat._id,
      });
      await ReviewModel.create({
        productId: product._id,
        userId,
        rating: 4,
        comment: "نظر تستی برای بررسی حذف همراه با محصول",
      });
      await InteractionModel.create({
        productId: product._id,
        userId,
        action: "view",
      });

      const res = await request(app)
        .delete(`/api/products/${product._id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 204);
      assert.equal(await ProductModel.findById(product._id), null);
      assert.equal(await ReviewModel.countDocuments({ productId: product._id }), 0);
      assert.equal(await InteractionModel.countDocuments({ productId: product._id }), 0);
    });

      const res = await request(app)
        .delete(`/api/products/${xiaomi._id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 204);
      const check = await ProductModel.findById(xiaomi._id);
      assert.equal(check, null);
    });

    it("باید حذف گروهی دو مرحله‌ای (428 -> 200) را با توکن تایید اجرا کند", async () => {
      const step1 = await request(app)
        .delete("/api/products/bulk?all=true")
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(step1.statusCode, 428);
      const token = step1.body.meta.confirmationToken;
      assert.ok(token);

      const step2 = await request(app)
        .delete(
          `/api/products/bulk?all=true&confirmationToken=${encodeURIComponent(token)}`,
        )
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(step2.statusCode, 200);
      assert.equal(step2.body.data.deleted, 2);
    });
  });
});
