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

describe("۱۸. تست پیشرفته نظرات: فیلترهای ادمین، اولویت خریداران واقعی و ثبت خودکار Wishlist", () => {
  let adminToken;
  let user1;
  let user1Token;
  let user2;
  let user2Token;
  let product;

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
      phoneNumber: "09121800001",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    user1 = await UserModel.create({
      phoneNumber: "09121800002",
      firstName: "کاربر",
      lastName: "امتیازبالا",
      role: "user",
    });
    user1Token = signToken(user1._id);

    user2 = await UserModel.create({
      phoneNumber: "09121800003",
      firstName: "خریدار",
      lastName: "واقعی",
      role: "user",
    });
    user2Token = signToken(user2._id);

    const cat = await CategoryModel.create({
      title: "دوربین",
      slug: "cameras",
    });
    product = await ProductModel.create({
      title: "دوربین سونی آلفا",
      slug: "sony-alpha",
      description: "دوربین بدون آینه فول فریم",
      price: 85000000,
      stock: 5,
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

  it("باید هنگام ثبت نظر با امتیاز ۴ یا ۵، به صورت خودکار یک تعامل wishlist برای کاربر ثبت کند", async () => {
    const res = await request(app)
      .post("/api/reviews")
      .set("Authorization", `Bearer ${user1Token}`)
      .send({
        productId: product._id.toString(),
        rating: 5,
        comment: "فوکوس خودکار این دوربین فوق‌العاده سریع و دقیق است.",
      });

    assert.equal(res.statusCode, 201);

    // صبر کوتاه برای ثبت غیرهمزمان تعامل
    await new Promise((r) => setTimeout(r, 100));

    const interaction = await InteractionModel.findOne({
      userId: user1._id,
      productId: product._id,
      action: "wishlist",
    });
    assert.ok(interaction);
    assert.equal(interaction.weight, 4);
  });

  it("باید در GET /api/reviews/my-reviews نظرات خود کاربر را با فیلتر status برگرداند", async () => {
    const myPending = await request(app)
      .get("/api/reviews/my-reviews?status=pending")
      .set("Authorization", `Bearer ${user1Token}`);

    assert.equal(myPending.statusCode, 200);
    assert.equal(myPending.body.data.length, 1);
    assert.equal(myPending.body.data[0].productId.title, "دوربین سونی آلفا");
  });

  it("باید در لیست عمومی نظرات محصول، به صورت پیش‌فرض نظرات خریداران واقعی (isVerifiedPurchase: true) را اول نمایش دهد", async () => {
    // تایید نظر user1 (که خریدار نبوده: isVerifiedPurchase = false)
    await ReviewModel.updateOne(
      { userId: user1._id },
      { $set: { status: "approved", isVerifiedPurchase: false } },
    );

    // ایجاد نظر تاییدشده برای user2 به عنوان خریدار واقعی (بعد از user1)
    await ReviewModel.create({
      productId: product._id,
      userId: user2._id,
      rating: 4,
      comment: "خرید بسیار خوبی بود و بسته‌بندی عالی داشت.",
      status: "approved",
      isVerifiedPurchase: true,
    });

    const listRes = await request(app).get(
      `/api/reviews/product/${product._id}`,
    );
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.data.length, 2);
    // با اینکه نظر user2 جدیدتر/امتیاز کمتر است، چون isVerifiedPurchase: true دارد باید اول بیاید
    assert.equal(listRes.body.data[0].isVerifiedPurchase, true);
    assert.equal(listRes.body.data[0].userId.firstName, "خریدار");

    // تست فیلتر verified=true در لیست نظرات محصول
    const onlyVerified = await request(app).get(
      `/api/reviews/product/${product._id}?verified=true`,
    );
    assert.equal(onlyVerified.body.data.length, 1);
    // اما متادیتای کلی (totalReviews) همچنان کل نظرات تاییدشده (۲ عدد) را نشان می‌دهد
    assert.equal(onlyVerified.body.meta.totalReviews, 2);
  });

  it("باید فیلترهای پنل ادمین (/api/reviews/admin/all) شامل minRating, maxRating, search و verified کار کنند", async () => {
    const adminRes = await request(app)
      .get(
        `/api/reviews/admin/all?minRating=4&maxRating=4&verified=true&search=${encodeURIComponent("بسته‌بندی")}`,
      )
      .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(adminRes.statusCode, 200);
    assert.equal(adminRes.body.data.length, 1);
    assert.equal(adminRes.body.data[0].rating, 4);

    // تست خطای minRating بیشتر از maxRating
    const badRange = await request(app)
      .get("/api/reviews/admin/all?minRating=5&maxRating=2")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(badRange.statusCode, 400);
  });

  it("نباید به کاربر عادی اجازه حذف نظرِ کاربر دیگر را بدهد (403 Forbidden)", async () => {
    const user2Review = await ReviewModel.findOne({ userId: user2._id });
    const res = await request(app)
      .delete(`/api/reviews/${user2Review._id}`)
      .set("Authorization", `Bearer ${user1Token}`);

    assert.equal(res.statusCode, 403);
  });
});
