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

describe("۱۱. تست پیشرفته کدهای تخفیف (Personal Codes, Filters & Bulk Delete)", () => {
  let adminToken;
  let user1;
  let user1Token;
  let user2;
  let user2Token;
  let product;
  let personalDiscount;
  let expiredDiscount;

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
      phoneNumber: "09121100001",
      password: "adminPassword123",
      firstName: "مدیر",
      lastName: "تخفیف‌ها",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    user1 = await UserModel.create({
      phoneNumber: "09121100002",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "ویژه",
      role: "user",
    });
    user1Token = signToken(user1._id);

    user2 = await UserModel.create({
      phoneNumber: "09121100003",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "دوم",
      role: "user",
    });
    user2Token = signToken(user2._id);

    const cat = await CategoryModel.create({
      title: "ساعت هوشمند",
      slug: "smart-watches",
    });

    product = await ProductModel.create({
      title: "اپل واچ سری ۹",
      slug: "apple-watch-s9",
      description: "ساعت هوشمند اپل با نمایشگر همیشه روشن",
      price: 20000000,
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

  it("باید از ساخت کد تخفیف fixed همراه با maxDiscount جلوگیری کند (400)", async () => {
    const res = await request(app)
      .post("/api/discounts")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        code: "FIXEDERR",
        type: "fixed",
        value: 500000,
        maxDiscount: 1000000, // برای fixed غیرمجاز است
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      });

    assert.equal(res.statusCode, 400);
  });

  it("باید کد تخفیف اختصاصی برای user1 بسازد و به user2 خطای 403 Forbidden بدهد", async () => {
    const createRes = await request(app)
      .post("/api/discounts")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        code: "VIPUSER1",
        type: "fixed",
        value: 2000000,
        minOrderAmount: 15000000,
        maxUses: 1,
        userId: user1._id.toString(),
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      });

    assert.equal(createRes.statusCode, 201);
    personalDiscount = createRes.body.data;

    // افزودن محصول به سبد هر دو کاربر
    await request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${user1Token}`)
      .send({ productId: product._id.toString(), quantity: 1 });

    await request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${user2Token}`)
      .send({ productId: product._id.toString(), quantity: 1 });

    // تلاش user2 برای استفاده از کد اختصاصی user1 -> باید 403 بخورد
    const user2Try = await request(app)
      .post("/api/discounts/validate")
      .set("Authorization", `Bearer ${user2Token}`)
      .send({ code: "VIPUSER1" });
    assert.equal(user2Try.statusCode, 403);

    // تلاش user1 -> باید 200 بگیرد
    const user1Try = await request(app)
      .post("/api/discounts/validate")
      .set("Authorization", `Bearer ${user1Token}`)
      .send({ code: "VIPUSER1" });
    assert.equal(user1Try.statusCode, 200);
    assert.equal(user1Try.body.data.discountAmount, 2000000);
  });

  it("باید وقتی ظرفیت کد تمام شده (exhausted) یا منقضی شده خطای 400 بدهد", async () => {
    // ثبت یک کد منقضی‌شده و یک کد با ظرفیت پرشده مستقیماً در دیتابیس
    expiredDiscount = await DiscountModel.create({
      code: "OLD2025",
      type: "percentage",
      value: 15,
      expiresAt: new Date(Date.now() - 86400000), // دیروز
    });

    await DiscountModel.create({
      code: "FULLCODE",
      type: "fixed",
      value: 500000,
      maxUses: 5,
      usedCount: 5,
      expiresAt: new Date(Date.now() + 86400000),
    });

    const expRes = await request(app)
      .post("/api/discounts/validate")
      .set("Authorization", `Bearer ${user1Token}`)
      .send({ code: "OLD2025" });
    assert.equal(expRes.statusCode, 400);
    assert.ok(expRes.body.message.includes("منقضی"));

    const fullRes = await request(app)
      .post("/api/discounts/validate")
      .set("Authorization", `Bearer ${user1Token}`)
      .send({ code: "FULLCODE" });
    assert.equal(fullRes.statusCode, 400);
    assert.ok(fullRes.body.message.includes("ظرفیت"));
  });

  it("باید فیلترهای پیشرفته ادمین (expired, exhausted, forEveryone) را به درستی اعمال کند", async () => {
    const exhaustedList = await request(app)
      .get("/api/discounts?exhausted=true")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(exhaustedList.statusCode, 200);
    assert.equal(exhaustedList.body.data.length, 1);
    assert.equal(exhaustedList.body.data[0].code, "FULLCODE");

    const personalList = await request(app)
      .get("/api/discounts?forEveryone=false")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(personalList.statusCode, 200);
    assert.equal(personalList.body.data.length, 1);
    assert.equal(personalList.body.data[0].code, "VIPUSER1");

    // ارسال همزمان userId و forEveryone=true باید خطای 400 بدهد
    const conflictFilter = await request(app)
      .get(`/api/discounts?userId=${user1._id}&forEveryone=true`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(conflictFilter.statusCode, 400);
  });

  it("باید در حذف گروهی دو مرحله‌ای با پارامتر expired=true فقط کدهای منقضی‌شده را پاک کند", async () => {
    const step1 = await request(app)
      .delete("/api/discounts/bulk?all=true&expired=true")
      .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(step1.statusCode, 428);
    assert.equal(step1.body.data.count, 1); // فقط OLD2025
    const token = step1.body.meta.confirmationToken;

    const step2 = await request(app)
      .delete(
        `/api/discounts/bulk?all=true&expired=true&confirmationToken=${encodeURIComponent(token)}`,
      )
      .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(step2.statusCode, 200);
    assert.equal(step2.body.data.deleted, 1);

    const remaining = await DiscountModel.countDocuments({});
    assert.equal(remaining, 2); // VIPUSER1 و FULLCODE باقی مانده‌اند
  });
});
