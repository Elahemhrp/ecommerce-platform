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
const ReviewModel = require("../src/modules/review/review.model");
const { Order, OrderItem } = require("../src/modules/order/order.model");
const PaymentModel = require("../src/modules/payment/payment.model");
const orderService = require("../src/modules/order/order.service");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۱۳. تست انقضای خودکار سفارشات (Order Job) و خرید تاییدشده در نظرات (Verified Purchase)", () => {
  let namelessUser;
  let userToken;
  let product;
  let originalAxiosPost;
  let authSeq = 5000;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await ensureTestMySQLDatabase();
    await ensureTestMySQLDatabase();
    await sequelize.sync();

    originalAxiosPost = axios.post;
    axios.post = async (url) => {
      if (url.includes("request.json")) {
        authSeq += 1;
        return {
          data: { data: { code: 100, authority: `A00000000000000${authSeq}` } },
        };
      }
      if (url.includes("verify.json")) {
        return { data: { data: { code: 100, ref_id: 11223344 } } };
      }
      throw new Error("Unexpected URL");
    };

    await PaymentModel.destroy({ where: {} });
    await OrderItem.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      ReviewModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    // کاربری که با OTP آمده و هنوز firstName و lastName ندارد
    namelessUser = await UserModel.create({
      phoneNumber: "09121300001",
      role: "user",
    });
    userToken = signToken(namelessUser._id);

    const cat = await CategoryModel.create({
      title: "مانیتور",
      slug: "monitors",
    });

    product = await ProductModel.create({
      title: "مانیتور ال‌جی اولتراگیر",
      slug: "lg-ultragear",
      description: "مانیتور گیمینگ ۱۴۴ هرتز",
      price: 18000000,
      stock: 3,
      categoryId: cat._id,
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
      ReviewModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  it("باید وقتی کاربر نام و آدرس ندارد در checkout خطای 400 بدهد و با ارسال آن‌ها در checkout پروفایلش را آپدیت کند", async () => {
    await request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 1 });

    // بدون آدرس و نام <- 400
    const failRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ shippingType: "normal" });
    assert.equal(failRes.statusCode, 400);

    // ارسال نام و آدرس مستقیم در بدنه checkout
    const okRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        shippingType: "normal",
        firstName: "سحر",
        lastName: "کریمی",
        address: "شیراز، بلوار چمران",
        city: "شیراز",
      });

    assert.equal(okRes.statusCode, 200);

    // بررسی ذخیره شدن نام در پروفایل کاربر در MongoDB
    const updatedUser = await UserModel.findById(namelessUser._id);
    assert.equal(updatedUser.firstName, "سحر");
    assert.equal(updatedUser.lastName, "کریمی");
  });

  it("باید سفارش‌های پرداخت‌نشده قدیمی را با cancelExpiredOrders لغو کند و موجودی انبار را برگرداند", async () => {
    // موجودی الان ۲ است (۱ عدد در تست قبل رزرو شد)
    const prodBefore = await ProductModel.findById(product._id);
    assert.equal(prodBefore.stock, 2);

    // بردن زمان ساخت سفارش به ۴۰ دقیقه قبل
    await sequelize.query(
      "UPDATE Orders SET createdAt = DATE_SUB(NOW(), INTERVAL 40 MINUTE)",
    );

    const { cancelled } = await orderService.cancelExpiredOrders(30);
    assert.equal(cancelled, 1);

    // موجودی باید به ۳ برگشته باشد
    const prodAfter = await ProductModel.findById(product._id);
    assert.equal(prodAfter.stock, 3);
  });

  it("باید پس از خرید و پرداخت موفق یک محصول، نظر کاربر روی آن محصول را با isVerifiedPurchase: true ثبت کند", async () => {
    // ثبت سفارش جدید و تایید پرداخت آن
    const checkoutRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        shippingType: "normal",
        address: "شیراز، بلوار چمران",
      });

    const authority = checkoutRes.body.data.paymentUrl.split("/").pop();
    const verifyRes = await request(app).get(
      `/api/payment/verify?Authority=${authority}&Status=OK`,
    );
    assert.equal(verifyRes.statusCode, 200);

    // بررسی افزایش purchaseCount محصول
    const prodUpdated = await ProductModel.findById(product._id);
    assert.equal(prodUpdated.purchaseCount, 1);

    // ثبت نظر روی همین محصول خریداری‌شده
    const reviewRes = await request(app)
      .post("/api/reviews")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        productId: product._id.toString(),
        rating: 5,
        comment: "من این مانیتور را خریدم و کیفیت تصویرش بی‌نظیر است!",
      });

    assert.equal(reviewRes.statusCode, 201);
    assert.equal(reviewRes.body.data.isVerifiedPurchase, true);
  });
});
