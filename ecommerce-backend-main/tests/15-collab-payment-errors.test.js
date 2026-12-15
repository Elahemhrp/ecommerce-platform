const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const axios = require("axios");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const CategoryModel = require("../src/modules/category/category.model");
const ProductModel = require("../src/modules/product/product.model");
const InteractionModel = require("../src/modules/interaction/interaction.model");
const { Order, OrderItem } = require("../src/modules/order/order.model");
const PaymentModel = require("../src/modules/payment/payment.model");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۱۵. تست Collaborative Filtering، خطاهای درگاه پرداخت و میان‌افزارهای خطا", () => {
  let userA;
  let userAToken;
  let userB;
  let prodShared;
  let prodNeighborOnly;
  let originalAxiosPost;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await ensureTestMySQLDatabase();
    await ensureTestMySQLDatabase();
    await sequelize.sync();
    originalAxiosPost = axios.post;

    await PaymentModel.destroy({ where: {} });
    await OrderItem.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      InteractionModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    userA = await UserModel.create({
      phoneNumber: "09121500001",
      firstName: "کاربر",
      lastName: "الف",
      address: "تهران، میدان آزادی",
    });
    userAToken = signToken(userA._id);

    userB = await UserModel.create({
      phoneNumber: "09121500002",
      firstName: "کاربر",
      lastName: "ب",
    });

    const cat1 = await CategoryModel.create({
      title: "دسته اول",
      slug: "cat-1",
    });
    const cat2 = await CategoryModel.create({
      title: "دسته دوم",
      slug: "cat-2",
    });

    prodShared = await ProductModel.create({
      title: "دوربین عکاسی کانن",
      slug: "canon-camera",
      description: "دوربین حرفه‌ای عکاسی",
      price: 40000000,
      stock: 5,
      categoryId: cat1._id,
    });

    // محصولی در دسته کاملاً متفاوت (cat2) بدون هیچ تگ مشترک، تا فقط از طریق Collaborative پیشنهاد شود
    prodNeighborOnly = await ProductModel.create({
      title: "سه‌پایه فیلم‌برداری",
      slug: "tripod-stand",
      description: "سه‌پایه آلومینیومی سبک",
      price: 3000000,
      stock: 5,
      categoryId: cat2._id,
    });

    // هر دو کاربر به prodShared علاقه نشان داده‌اند (ایجاد شباهت کسینوسی بین userA و userB)
    // و userB علاوه بر آن، prodNeighborOnly را هم خریده است
    await InteractionModel.create([
      {
        userId: userA._id,
        productId: prodShared._id,
        action: "purchase",
        weight: 5,
      },
      {
        userId: userB._id,
        productId: prodShared._id,
        action: "purchase",
        weight: 5,
      },
      {
        userId: userB._id,
        productId: prodNeighborOnly._id,
        action: "purchase",
        weight: 5,
      },
    ]);
  });

  after(async () => {
    axios.post = originalAxiosPost;
    await PaymentModel.destroy({ where: {} });
    await OrderItem.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      InteractionModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  it("باید از طریق الگوریتم Collaborative Filtering محصولِ کاربر مشابه (userB) را به userA پیشنهاد دهد", async () => {
    const res = await request(app)
      .get("/api/recommendations/my-recommendations")
      .set("Authorization", `Bearer ${userAToken}`);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.isColdStart, false);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0]._id, prodNeighborOnly._id.toString());
  });

  it("باید در صورت بازگشت ناموفق از درگاه بانکی (Status=NOK)، پرداخت و سفارش را لغو و موجودی را آزاد کند (400)", async () => {
    axios.post = async () => ({
      data: {
        data: { code: 100, authority: "A0000000000000000000000000009999" },
      },
    });

    await request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ productId: prodShared._id.toString(), quantity: 2 });

    const checkoutRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ shippingType: "normal" });
    assert.equal(checkoutRes.statusCode, 200);

    // موجودی باید از ۵ به ۳ کاهش یافته باشد
    const stockReserved = await ProductModel.findById(prodShared._id);
    assert.equal(stockReserved.stock, 3);

    // انصراف کاربر در صفحه بانک (Status=NOK)
    const verifyRes = await request(app).get(
      "/api/payment/verify?Authority=A0000000000000000000000000009999&Status=NOK",
    );
    assert.equal(verifyRes.statusCode, 400);

    // موجودی باید دوباره به ۵ برگشته باشد و سفارش cancelled شده باشد
    const stockReleased = await ProductModel.findById(prodShared._id);
    assert.equal(stockReleased.stock, 5);

    const orderCheck = await Order.findByPk(checkoutRes.body.data.orderId);
    assert.equal(orderCheck.status, "cancelled");
    assert.equal(orderCheck.paymentStatus, "failed");
  });

  it("باید به مسیرهای ناموجود خطای 404 استاندارد و به JSON خراب (Malformed JSON) خطای 400 بدهد", async () => {
    const notFound = await request(app).get("/api/unknown-route-123");
    assert.equal(notFound.statusCode, 404);
    assert.equal(notFound.body.success, false);

    const badJson = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"identifier": "09121111111", "password": '); // JSON ناقص

    assert.equal(badJson.statusCode, 400);
    assert.ok(badJson.body.message.includes("JSON"));
  });
});
