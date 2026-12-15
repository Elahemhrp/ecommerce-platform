const {
  ensureTestMySQLDatabase,
  waitFor,
  closeAllConnections,
} = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const axios = require("axios");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const CategoryModel = require("../src/modules/category/category.model");
const ProductModel = require("../src/modules/product/product.model");
const DiscountModel = require("../src/modules/discount/discount.model");
const ReviewModel = require("../src/modules/review/review.model");
const InteractionModel = require("../src/modules/interaction/interaction.model");
const { Order, OrderItem } = require("../src/modules/order/order.model");
const PaymentModel = require("../src/modules/payment/payment.model");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient } = require("../src/config/redis");

const uniquePhone = () =>
  `09${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;

const cleanAll = async () => {
  await PaymentModel.destroy({ where: {} });
  await OrderItem.destroy({ where: {} });
  await Order.destroy({ where: {} });
  await Promise.all([
    UserModel.deleteMany({}),
    CategoryModel.deleteMany({}),
    ProductModel.deleteMany({}),
    DiscountModel.deleteMany({}),
    ReviewModel.deleteMany({}),
    InteractionModel.deleteMany({}),
    redisClient.flushdb(),
  ]);
};

describe("۲۱. تست جامع همزمانی و شرایط مسابقه (Concurrency & Race Conditions)", () => {
  let user1;
  let user1Token;
  let user2;
  let user2Token;
  let category;
  let originalAxiosPost;
  let authCounter = 9000;

  before(async () => {
    await ensureTestMySQLDatabase();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await Promise.all([
      UserModel.init(),
      ProductModel.init(),
      DiscountModel.init(),
      ReviewModel.init(),
    ]);
    await sequelize.sync();

    originalAxiosPost = axios.post;
    axios.post = async (url) => {
      if (url.includes("request.json")) {
        authCounter += 1;
        return {
          data: {
            data: {
              code: 100,
              authority: `A000000000000000000000000000${authCounter}`,
            },
          },
        };
      }
      if (url.includes("verify.json")) {
        await new Promise((r) => setTimeout(r, 30));
        return { data: { data: { code: 100, ref_id: 777888999 } } };
      }
      throw new Error("Unexpected URL");
    };

    await cleanAll();

    user1 = await UserModel.create({
      phoneNumber: uniquePhone(),
      firstName: "خریدار",
      lastName: "اول",
      address: "تهران، خیابان آزادی، پلاک ۱",
      role: "user",
    });
    user1Token = signToken(user1._id);

    user2 = await UserModel.create({
      phoneNumber: uniquePhone(),
      firstName: "خریدار",
      lastName: "دوم",
      address: "تهران، خیابان انقلاب، پلاک ۲",
      role: "user",
    });
    user2Token = signToken(user2._id);

    category = await CategoryModel.create({
      title: "کالاهای کمیاب",
      slug: `rare-items-${Date.now()}`,
    });
  });

  after(async () => {
    axios.post = originalAxiosPost;
    await cleanAll();
    await closeAllConnections();
  });

  it("۱. دو Checkout همزمان برای آخرین واحد موجودی (stock: 1): فقط یکی باید موفق شود و موجودی منفی نشود", async () => {
    const lastItemProduct = await ProductModel.create({
      title: "کنسول محدود PS5 Pro",
      slug: `ps5-pro-limited-${Date.now()}`,
      description: "فقط ۱ عدد در انبار موجود است",
      price: 50000000,
      stock: 1,
      categoryId: category._id,
    });

    await Promise.all([
      request(app)
        .post("/api/cart")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({ productId: lastItemProduct._id.toString(), quantity: 1 }),
      request(app)
        .post("/api/cart")
        .set("Authorization", `Bearer ${user2Token}`)
        .send({ productId: lastItemProduct._id.toString(), quantity: 1 }),
    ]);

    const [res1, res2] = await Promise.all([
      request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({ shippingType: "normal" }),
      request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${user2Token}`)
        .send({ shippingType: "normal" }),
    ]);

    assert.deepEqual([res1.statusCode, res2.statusCode].sort(), [200, 400]);

    const freshProduct = await ProductModel.findById(lastItemProduct._id);
    assert.equal(freshProduct.stock, 0);
  });

  it("۲. دو Checkout همزمان با کد تخفیف تک‌ظرفیتی (maxUses: 1): فقط یکی باید کد را رزرو کند", async () => {
    const abundantProduct = await ProductModel.create({
      title: "هدفون استودیویی",
      slug: `studio-headphones-${Date.now()}`,
      description: "هدفون با موجودی کافی برای تست همزمانی تخفیف",
      price: 10000000,
      stock: 10,
      categoryId: category._id,
    });

    const singleUseDiscount = await DiscountModel.create({
      code: `ONLYONE${Date.now()}`,
      type: "fixed",
      value: 2000000,
      maxUses: 1,
      expiresAt: new Date(Date.now() + 86400000),
    });

    await redisClient.flushdb();

    for (const user of [user1Token, user2Token]) {
      await request(app)
        .post("/api/cart")
        .set("Authorization", `Bearer ${user}`)
        .send({ productId: abundantProduct._id.toString(), quantity: 1 });
      await request(app)
        .post("/api/cart/discount")
        .set("Authorization", `Bearer ${user}`)
        .send({ code: singleUseDiscount.code });
    }

    const [res1, res2] = await Promise.all([
      request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${user1Token}`)
        .send({ shippingType: "normal" }),
      request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${user2Token}`)
        .send({ shippingType: "normal" }),
    ]);

    const successCount = [res1, res2].filter(
      (r) => r.statusCode === 200,
    ).length;
    const failCount = [res1, res2].filter((r) =>
      [400, 409].includes(r.statusCode),
    ).length;
    assert.equal(successCount, 1);
    assert.equal(failCount, 1);

    const freshDiscount = await DiscountModel.findById(singleUseDiscount._id);
    assert.equal(freshDiscount.usedCount, 1);

    const freshProduct = await ProductModel.findById(abundantProduct._id);
    assert.equal(freshProduct.stock, 9);
  });

  it("۳. دو Verify همزمان برای یک Authority: purchaseCount و تعامل purchase فقط یک بار اعمال شوند", async () => {
    const verifyProduct = await ProductModel.create({
      title: "ساعت هوشمند گارمین",
      slug: `garmin-watch-${Date.now()}`,
      description: "ساعت ورزشی حرفه‌ای",
      price: 25000000,
      stock: 5,
      purchaseCount: 0,
      categoryId: category._id,
    });

    await redisClient.flushdb();
    await request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${user1Token}`)
      .send({ productId: verifyProduct._id.toString(), quantity: 2 });

    const checkoutRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${user1Token}`)
      .send({ shippingType: "normal" });
    assert.equal(checkoutRes.statusCode, 200);

    const authority = checkoutRes.body.data.paymentUrl.split("/").pop();

    const [v1, v2] = await Promise.all([
      request(app).get(`/api/payment/verify?Authority=${authority}&Status=OK`),
      request(app).get(`/api/payment/verify?Authority=${authority}&Status=OK`),
    ]);
    assert.equal(v1.statusCode, 200);
    assert.equal(v2.statusCode, 200);

    await waitFor(() =>
      InteractionModel.findOne({
        userId: user1._id,
        productId: verifyProduct._id,
        action: "purchase",
      }),
    );
    await new Promise((r) => setTimeout(r, 300));

    const updatedProduct = await ProductModel.findById(verifyProduct._id);
    assert.equal(updatedProduct.purchaseCount, 2);

    const purchaseInteractions = await InteractionModel.countDocuments({
      userId: user1._id,
      productId: verifyProduct._id,
      action: "purchase",
    });
    assert.equal(purchaseInteractions, 1);
  });

  it("۴. دو درخواست ثبت نظر همزمان توسط یک کاربر روی یک محصول: یکی 201 و دیگری 409 بگیرد", async () => {
    const reviewProduct = await ProductModel.create({
      title: "میکروفون رود",
      slug: `rode-microphone-${Date.now()}`,
      description: "میکروفون استودیویی پادکست",
      price: 12000000,
      stock: 5,
      categoryId: category._id,
    });

    const payload = {
      productId: reviewProduct._id.toString(),
      rating: 5,
      comment: "تست ارسال همزمان دو نظر یکسان برای بررسی Unique Index",
    };

    const [r1, r2] = await Promise.all([
      request(app)
        .post("/api/reviews")
        .set("Authorization", `Bearer ${user1Token}`)
        .send(payload),
      request(app)
        .post("/api/reviews")
        .set("Authorization", `Bearer ${user1Token}`)
        .send(payload),
    ]);
    assert.deepEqual([r1.statusCode, r2.statusCode].sort(), [201, 409]);

    const totalReviews = await ReviewModel.countDocuments({
      productId: reviewProduct._id,
      userId: user1._id,
    });
    assert.equal(totalReviews, 1);

    // ثبت نظر ۵ستاره، تعامل wishlist را پس‌زمینه می‌نویسد
    const wish = await waitFor(() =>
      InteractionModel.findOne({
        userId: user1._id,
        productId: reviewProduct._id,
        action: "wishlist",
      }),
    );
    assert.equal(wish.weight, 4);
  });
});
