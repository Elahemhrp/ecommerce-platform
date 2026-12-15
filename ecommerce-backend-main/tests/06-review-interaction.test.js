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
const InteractionModel = require("../src/modules/interaction/interaction.model");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۶. تست جامع ماژول‌های نظرات (Review) و تعاملات (Interaction)", () => {
  let adminToken;
  let user1;
  let user1Token;
  let user2;
  let user2Token;
  let testProduct;
  let review1;
  let review2;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await ensureTestMySQLDatabase();
    await ensureTestMySQLDatabase();
    await sequelize.sync();

    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      ReviewModel.deleteMany({}),
      InteractionModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    const admin = await UserModel.create({
      phoneNumber: "09126000001",
      password: "adminPassword123",
      firstName: "مدیر",
      lastName: "نظرات",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    user1 = await UserModel.create({
      phoneNumber: "09126000002",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "اول",
      role: "user",
    });
    user1Token = signToken(user1._id);

    user2 = await UserModel.create({
      phoneNumber: "09126000003",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "دوم",
      role: "user",
    });
    user2Token = signToken(user2._id);

    const cat = await CategoryModel.create({
      title: "لوازم جانبی",
      slug: "accessories",
    });

    testProduct = await ProductModel.create({
      title: "هدفون بی‌سیم سونی",
      slug: "sony-headphones",
      description: "هدفون با قابلیت حذف نویز فوق‌العاده",
      price: 12000000,
      stock: 10,
      categoryId: cat._id,
    });
  });

  after(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      ReviewModel.deleteMany({}),
      InteractionModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  // =========================================================================
  // بخش اول: تعاملات کاربر (Interaction Module)
  // =========================================================================
  describe("Interaction Module (POST /, GET /me, GET /top-products)", () => {
    it("باید از ثبت مستقیم اکشن‌های سیستمی مثل purchase توسط کلاینت جلوگیری کند (400)", async () => {
      const res = await request(app)
        .post("/api/interactions")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({
          productId: testProduct._id.toString(),
          action: "purchase",
        });

      assert.equal(res.statusCode, 400);
    });

    it("باید تعامل view را با وزن 1 ثبت کند و از ثبت مجدد آن در کمتر از ۱۰ دقیقه جلوگیری کند (Dedupe)", async () => {
      const firstView = await request(app)
        .post("/api/interactions")
        .set("Authorization", `Bearer ${user1Token}`)
        .set("User-Agent", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)")
        .send({
          productId: testProduct._id.toString(),
          action: "view",
          timeSpent: 45,
        });

      assert.equal(firstView.statusCode, 201);
      assert.equal(firstView.body.data.weight, 1);
      assert.equal(firstView.body.data.metadata.deviceType, "mobile");

      // ارسال مجدد همان view بلافاصله باید همان رکورد قبلی را برگرداند
      const secondView = await request(app)
        .post("/api/interactions")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({
          productId: testProduct._id.toString(),
          action: "view",
        });

      assert.equal(secondView.statusCode, 201);
      assert.equal(secondView.body.data._id, firstView.body.data._id);
    });

    it("باید تعامل wishlist را با وزن 4 ثبت کند و در /me و /top-products نمایش دهد", async () => {
      const wishRes = await request(app)
        .post("/api/interactions")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({
          productId: testProduct._id.toString(),
          action: "wishlist",
        });

      assert.equal(wishRes.statusCode, 201);
      assert.equal(wishRes.body.data.weight, 4);

      // بررسی لیست تعاملات من
      const myRes = await request(app)
        .get("/api/interactions/me")
        .set("Authorization", `Bearer ${user1Token}`);
      assert.equal(myRes.statusCode, 200);
      assert.equal(myRes.body.data.length, 2); // view + wishlist

      // بررسی محصولات پرطرفدار (مجموع وزن: 1 + 4 = 5)
      const topRes = await request(app).get("/api/interactions/top-products");
      assert.equal(topRes.statusCode, 200);
      assert.equal(topRes.body.data.length, 1);
      assert.equal(topRes.body.data[0].score, 5);

      // بررسی دسترسی ادمین به تعاملات یک کاربر خاص
      const adminRes = await request(app)
        .get(`/api/interactions/admin/user/${user1._id}`)
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(adminRes.statusCode, 200);
      assert.equal(adminRes.body.data.length, 2);
    });
  });

  describe("Wishlist (GET /wishlist, DELETE /wishlist/:productId)", () => {
    it("افزودن تکراری ساخته نمی‌شود، لیست یکتاست و حذف کار می‌کند (idempotent)", async () => {
      const pid = testProduct._id.toString();
      const add = () =>
        request(app)
          .post("/api/interactions")
          .set("Authorization", `Bearer ${user2Token}`)
          .send({ productId: pid, action: "wishlist" });

      const first = await add();
      const second = await add();
      assert.equal(first.statusCode, 201);
      assert.equal(second.body.data._id, first.body.data._id);
      assert.equal(await InteractionModel.countDocuments({ userId: user2._id, action: "wishlist" }), 1);

      const list = await request(app)
        .get("/api/interactions/wishlist")
        .set("Authorization", `Bearer ${user2Token}`);
      assert.equal(list.statusCode, 200);
      assert.equal(list.body.data.length, 1);
      assert.equal(list.body.data[0].productId._id, pid);
      assert.equal(list.body.data[0].action, "wishlist");

      // کاربر دیگر لیست این کاربر را نمی‌بیند
      const other = await request(app)
        .get("/api/interactions/wishlist")
        .set("Authorization", `Bearer ${user1Token}`);
      assert.equal(other.body.data.some((i) => i.productId._id === pid && String(i._id) === String(first.body.data._id)), false);

      const del = await request(app)
        .delete(`/api/interactions/wishlist/${pid}`)
        .set("Authorization", `Bearer ${user2Token}`);
      assert.equal(del.statusCode, 200);
      assert.equal(del.body.data.removed, 1);

      const again = await request(app)
        .delete(`/api/interactions/wishlist/${pid}`)
        .set("Authorization", `Bearer ${user2Token}`);
      assert.equal(again.statusCode, 200);
      assert.equal(again.body.data.removed, 0);

      const empty = await request(app)
        .get("/api/interactions/wishlist")
        .set("Authorization", `Bearer ${user2Token}`);
      assert.equal(empty.body.data.length, 0);
    });

    it("بدون توکن ۴۰۱ و با شناسه نامعتبر ۴۰۰ می‌دهد", async () => {
      assert.equal((await request(app).get("/api/interactions/wishlist")).statusCode, 401);
      const bad = await request(app)
        .delete("/api/interactions/wishlist/not-an-id")
        .set("Authorization", `Bearer ${user1Token}`);
      assert.equal(bad.statusCode, 400);
    });
  });

  // =========================================================================
  // بخش دوم: ثبت نظر، تایید ادمین و خلاصه امتیازات (Review Module)
  // =========================================================================
  describe("Review Module (Create, Moderate, Summary & Delete)", () => {
    it("باید نظر کاربر اول و دوم را با وضعیت اولیه pending ثبت کند (201)", async () => {
      const res1 = await request(app)
        .post("/api/reviews")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({
          productId: testProduct._id.toString(),
          rating: 5,
          comment: "کیفیت صدای فوق‌العاده‌ای دارد و باتری عالی نگه می‌دارد.",
        });

      assert.equal(res1.statusCode, 201);
      assert.equal(res1.body.data.status, "pending");
      review1 = res1.body.data;

      const res2 = await request(app)
        .post("/api/reviews")
        .set("Authorization", `Bearer ${user2Token}`)
        .send({
          productId: testProduct._id.toString(),
          rating: 3,
          comment: "کیفیت خوبه ولی کمی روی گوش سنگین است.",
        });

      assert.equal(res2.statusCode, 201);
      review2 = res2.body.data;
    });

    it("باید از ثبت نظر تکراری توسط همان کاربر روی یک محصول جلوگیری کند (409)", async () => {
      const dupRes = await request(app)
        .post("/api/reviews")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({
          productId: testProduct._id.toString(),
          rating: 4,
          comment: "تلاش برای ثبت نظر دوم روی همان محصول قبلی.",
        });

      assert.equal(dupRes.statusCode, 409);
    });

    it("متن نظر یک‌کاراکتری رد می‌شود (400) ولی دو کاراکتری مثل «بد» معتبر است", async () => {
      const tooShort = await request(app)
        .post("/api/reviews")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({ productId: testProduct._id.toString(), rating: 1, comment: "ب" });
      assert.equal(tooShort.statusCode, 400);

      // اعتبارسنجی رد نمی‌شود؛ فقط چون user1 قبلاً نظر داده به ۴۰۹ می‌رسد
      const twoChars = await request(app)
        .post("/api/reviews")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({ productId: testProduct._id.toString(), rating: 1, comment: "بد" });
      assert.equal(twoChars.statusCode, 409);
    });

    it("نباید نظرات pending را در لیست عمومی نظرات محصول نمایش دهد", async () => {
      const pubList = await request(app).get(
        `/api/reviews/product/${testProduct._id}`,
      );
      assert.equal(pubList.statusCode, 200);
      assert.equal(pubList.body.data.length, 0);
      assert.equal(pubList.body.meta.totalReviews, 0);
    });

    it("باید با تایید نظرات توسط ادمین (PATCH /api/reviews/:id/status)، میانگین و توزیع امتیازات را دقیق محاسبه کند", async () => {
      const approve1 = await request(app)
        .patch(`/api/reviews/${review1._id}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "approved" });
      assert.equal(approve1.statusCode, 200);

      const approve2 = await request(app)
        .patch(`/api/reviews/${review2._id}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "approved" });
      assert.equal(approve2.statusCode, 200);

      // ۱. بررسی لیست عمومی نظرات محصول (میانگین 5 و 3 = 4)
      const pubList = await request(app).get(
        `/api/reviews/product/${testProduct._id}`,
      );
      assert.equal(pubList.statusCode, 200);
      assert.equal(pubList.body.data.length, 2);
      assert.equal(pubList.body.meta.avgRating, 4);
      assert.equal(pubList.body.meta.totalReviews, 2);

      // ۲. بررسی خلاصه امتیازات (/summary)
      const summaryRes = await request(app).get(
        `/api/reviews/product/${testProduct._id}/summary`,
      );
      assert.equal(summaryRes.statusCode, 200);
      assert.equal(summaryRes.body.data.average, 4);
      assert.equal(summaryRes.body.data.total, 2);
      assert.equal(summaryRes.body.data.distribution["5"], 1);
      assert.equal(summaryRes.body.data.distribution["3"], 1);
    });

    it("باید با حذف نظر توسط صاحب آن (204)، میانگین امتیازات را بلافاصله بروز کند", async () => {
      const delRes = await request(app)
        .delete(`/api/reviews/${review2._id}`)
        .set("Authorization", `Bearer ${user2Token}`);
      assert.equal(delRes.statusCode, 204);

      const summaryRes = await request(app).get(
        `/api/reviews/product/${testProduct._id}/summary`,
      );
      assert.equal(summaryRes.body.data.average, 5);
      assert.equal(summaryRes.body.data.total, 1);
    });
  });
});
