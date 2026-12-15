const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const CategoryModel = require("../src/modules/category/category.model");
const ProductModel = require("../src/modules/product/product.model");
const ReviewModel = require("../src/modules/review/review.model");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۱۴. تست امنیت حذف گروهی دو مرحله‌ای (Two-Step Bulk Delete Security)", () => {
  let admin1Token;
  let admin2Token;
  let user1;
  let user2;
  let product;
  let rev1;
  let rev2;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      ReviewModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    const admin1 = await UserModel.create({
      phoneNumber: "09121400001",
      password: "adminPassword123",
      role: "admin",
    });
    admin1Token = signToken(admin1._id);

    const admin2 = await UserModel.create({
      phoneNumber: "09121400002",
      password: "adminPassword123",
      role: "admin",
    });
    admin2Token = signToken(admin2._id);

    user1 = await UserModel.create({
      phoneNumber: "09121400003",
      role: "user",
    });
    user2 = await UserModel.create({
      phoneNumber: "09121400004",
      role: "user",
    });

    const cat = await CategoryModel.create({
      title: "کیبورد",
      slug: "keyboards",
    });
    product = await ProductModel.create({
      title: "کیبورد مکانیکال",
      slug: "mech-keyboard",
      description: "کیبورد مکانیکال با سوئیچ قرمز",
      price: 4000000,
      stock: 5,
      categoryId: cat._id,
    });

    rev1 = await ReviewModel.create({
      productId: product._id,
      userId: user1._id,
      rating: 5,
      comment: "کیبورد فوق‌العاده خوش‌دست و باکیفیتی است.",
      status: "rejected",
    });

    rev2 = await ReviewModel.create({
      productId: product._id,
      userId: user2._id,
      rating: 2,
      comment: "صدای کلیدهای آن برای محیط کار کمی زیاد است.",
      status: "pending",
    });
  });

  after(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      ReviewModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  it("باید وقتی نه ids و نه all=true ارسال شده (یا هر دو با هم ارسال شده) خطای 400 بدهد", async () => {
    const neither = await request(app)
      .delete("/api/reviews/bulk")
      .set("Authorization", `Bearer ${admin1Token}`);
    assert.equal(neither.statusCode, 400);

    const both = await request(app)
      .delete(`/api/reviews/bulk?all=true&ids=${rev1._id}`)
      .set("Authorization", `Bearer ${admin1Token}`);
    assert.equal(both.statusCode, 400);
  });

  it("باید از استفاده توکن تاییدِ ادمین اول توسط ادمین دوم جلوگیری کند (403 Forbidden)", async () => {
    const step1 = await request(app)
      .delete(`/api/reviews/bulk?ids=${rev1._id}`)
      .set("Authorization", `Bearer ${admin1Token}`);

    assert.equal(step1.statusCode, 428);
    const token = step1.body.meta.confirmationToken;

    // تلاش ادمین دوم برای استفاده از توکن ادمین اول
    const hijackRes = await request(app)
      .delete(
        `/api/reviews/bulk?ids=${rev1._id}&confirmationToken=${encodeURIComponent(token)}`,
      )
      .set("Authorization", `Bearer ${admin2Token}`);

    assert.equal(hijackRes.statusCode, 403);
  });

  it("باید وقتی لیست شناسه‌ها یا فیلتر در مرحله دوم تغییر می‌کند خطای 403 بدهد", async () => {
    const step1 = await request(app)
      .delete(`/api/reviews/bulk?ids=${rev1._id}`)
      .set("Authorization", `Bearer ${admin1Token}`);
    const token = step1.body.meta.confirmationToken;

    // تغییر هدف از rev1 به هر دو نظر در مرحله دوم!
    const mismatchRes = await request(app)
      .delete(
        `/api/reviews/bulk?ids=${rev1._id},${rev2._id}&confirmationToken=${encodeURIComponent(token)}`,
      )
      .set("Authorization", `Bearer ${admin1Token}`);

    assert.equal(mismatchRes.statusCode, 403);
  });

  it("باید وقتی تعداد رکوردهای هدف بین مرحله اول و دوم تغییر می‌کند خطای 409 Conflict بدهد", async () => {
    // مرحله ۱: درخواست حذف همه نظرات (الان ۲ نظر وجود دارد)
    const step1 = await request(app)
      .delete("/api/reviews/bulk?all=true")
      .set("Authorization", `Bearer ${admin1Token}`);
    assert.equal(step1.statusCode, 428);
    assert.equal(step1.body.data.count, 2);
    const token = step1.body.meta.confirmationToken;

    // یکی از نظرات قبل از تایید نهایی پاک می‌شود (تغییر تعداد از ۲ به ۱)
    await ReviewModel.findByIdAndDelete(rev1._id);

    // مرحله ۲: ارسال توکن قبلی -> باید به خاطر تغییر تعداد 409 بدهد
    const step2 = await request(app)
      .delete(
        `/api/reviews/bulk?all=true&confirmationToken=${encodeURIComponent(token)}`,
      )
      .set("Authorization", `Bearer ${admin1Token}`);

    assert.equal(step2.statusCode, 409);
    assert.ok(step2.body.message.includes("تغییر کرده"));
  });

  it("باید توکن دستکاری‌شده را 400 و توکن صادرشده برای ماژول دیگر را 403 بدهد", async () => {
    const category = await CategoryModel.create({
      title: "دسته تست توکن",
      slug: `token-cat-${Date.now()}`,
    });
    await ProductModel.create({
      title: "محصول تست توکن",
      slug: `token-prod-${Date.now()}`,
      description: "توضیحات کافی برای تست توکن",
      price: 1000000,
      stock: 1,
      categoryId: category._id,
    });

    const tampered = await request(app)
      .delete(
        "/api/products/bulk?all=true&confirmationToken=eyJhbGciOiJIUzI1NiJ9.invalid.signature",
      )
      .set("Authorization", `Bearer ${admin1Token}`);
    assert.equal(tampered.statusCode, 400);

    const step1 = await request(app)
      .delete("/api/categories/bulk?all=true")
      .set("Authorization", `Bearer ${admin1Token}`);
    assert.equal(step1.statusCode, 428);
    const categoryToken = step1.body.meta.confirmationToken;

    const cross = await request(app)
      .delete(
        `/api/products/bulk?all=true&confirmationToken=${encodeURIComponent(categoryToken)}`,
      )
      .set("Authorization", `Bearer ${admin1Token}`);
    assert.equal(cross.statusCode, 403);
  });

});
