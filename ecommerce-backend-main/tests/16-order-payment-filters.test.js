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
const DiscountModel = require("../src/modules/discount/discount.model");
const { Order, OrderItem } = require("../src/modules/order/order.model");
const PaymentModel = require("../src/modules/payment/payment.model");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۱۶. تست فیلترهای پیشرفته سفارش و پرداخت، خطای درگاه (502) و Idempotency", () => {
  let adminToken;
  let user;
  let userToken;
  let product;
  let originalAxiosPost;
  let paidOrderId;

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
      DiscountModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    const admin = await UserModel.create({
      phoneNumber: "09121600001",
      password: "adminPassword123",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    user = await UserModel.create({
      phoneNumber: "09121600002",
      firstName: "امیر",
      lastName: "رضایی",
      address: "اصفهان، خیابان چهارباغ",
      role: "user",
    });
    userToken = signToken(user._id);

    const cat = await CategoryModel.create({ title: "تبلت", slug: "tablets" });
    product = await ProductModel.create({
      title: "آیپد ایر M2",
      slug: "ipad-air-m2",
      description: "تبلت اپل با تراشه قدرتمند M2",
      price: 35000000,
      stock: 10,
      categoryId: cat._id,
    });

    await DiscountModel.create({
      code: "IPAD500",
      type: "fixed",
      value: 500000,
      expiresAt: new Date(Date.now() + 86400000),
    });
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
      DiscountModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  it("باید وقتی درگاه زرین‌پال در لحظه ایجاد لینک پرداخت قطع است خطای 502 بدهد و سفارش را خودکار لغو و موجودی را آزاد کند", async () => {
    // شبیه‌سازی قطع بودن درگاه بانک
    axios.post = async () => {
      throw new Error("Network timeout");
    };

    await request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 2 });

    const res = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ shippingType: "normal" });

    assert.equal(res.statusCode, 502);

    // موجودی که رزرو شده بود باید بلافاصله به ۱۰ برگشته باشد
    const prodAfter = await ProductModel.findById(product._id);
    assert.equal(prodAfter.stock, 10);
  });

  it("باید پرداخت موفق با کد 101 (Verified قبلی در زرین‌پال) و فراخوانی تکراری /verify را بدون خطا مدیریت کند (Idempotency)", async () => {
    axios.post = async (url) => {
      if (url.includes("request.json")) {
        return {
          data: {
            data: { code: 100, authority: "A0000000000000000000000000001616" },
          },
        };
      }
      if (url.includes("verify.json")) {
        return { data: { data: { code: 101, ref_id: 555666777 } } };
      }
    };

    await request(app)
      .post("/api/cart/discount")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ code: "IPAD500" });

    const checkoutRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ shippingType: "express" });

    assert.equal(checkoutRes.statusCode, 200);
    paidOrderId = checkoutRes.body.data.orderId;

    // بار اول تایید
    const verify1 = await request(app).get(
      "/api/payment/verify?Authority=A0000000000000000000000000001616&Status=OK",
    );
    assert.equal(verify1.statusCode, 200);
    assert.equal(verify1.body.data.refId, "555666777");

    // بار دوم تایید همان تراکنش (وقتی قبلاً در دیتابیس success شده)
    const verify2 = await request(app).get(
      "/api/payment/verify?Authority=A0000000000000000000000000001616&Status=OK",
    );
    assert.equal(verify2.statusCode, 200);
    assert.equal(verify2.body.data.refId, "555666777");
  });

  it("باید فیلترهای پیشرفته سفارشات در پنل ادمین (hasDiscount, discountCode, shippingType, search, minAmount/maxAmount) کار کنند", async () => {
    // ۱. فیلتر سفارش‌های دارای تخفیف و ارسال پیشتاز
    const res1 = await request(app)
      .get("/api/orders/admin/all?hasDiscount=true&shippingType=express")
      .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(res1.statusCode, 200);
    assert.equal(res1.body.data.length, 1);
    assert.equal(res1.body.data[0].id, paidOrderId);
    assert.equal(res1.body.data[0].user.firstName, "امیر");

    // ۲. جستجو بر اساس refId
    const res2 = await request(app)
      .get("/api/orders/admin/all?search=555666777")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(res2.statusCode, 200);
    assert.equal(res2.body.data.length, 1);

    // ۳. دریافت جزئیات سفارش تکی توسط ادمین همراه با تراکنش‌ها و کاربر
    const singleAdmin = await request(app)
      .get(`/api/orders/admin/${paidOrderId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(singleAdmin.statusCode, 200);
    assert.equal(singleAdmin.body.data.payments.length, 1);
    assert.equal(singleAdmin.body.data.user.phoneNumber, "09121600002");
  });

  it("باید فیلترهای لیست پرداخت‌ها (search روی authority/refId، gateway و بازه مبلغ) را به درستی اعمال کند", async () => {
    const res = await request(app)
      .get(
        `/api/payment/admin/all?gateway=zarinpal&search=555666777&userId=${user._id}`,
      )
      .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].refId, "555666777");

    // تست خطای بازه مبلغ معکوس (minAmount > maxAmount)
    const badRange = await request(app)
      .get("/api/payment/my-payments?minAmount=500000&maxAmount=100000")
      .set("Authorization", `Bearer ${userToken}`);
    assert.equal(badRange.statusCode, 400);
  });
});
