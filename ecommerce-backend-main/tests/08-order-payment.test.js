const {
  closeAllConnections,
  waitFor,
  ensureTestMySQLDatabase,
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
const InteractionModel = require("../src/modules/interaction/interaction.model");
const { Order, OrderItem } = require("../src/modules/order/order.model");
const PaymentModel = require("../src/modules/payment/payment.model");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient } = require("../src/config/redis");

describe("۸. تست جامع سفارشات و درگاه پرداخت (Order & Payment Module)", () => {
  let adminToken;
  let buyerUser;
  let buyerToken;
  let testProduct;
  let testDiscount;
  let originalAxiosPost;
  let authorityCounter = 1000;

  before(async () => {
    await ensureTestMySQLDatabase();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await sequelize.sync();

    originalAxiosPost = axios.post;
    axios.post = async (url) => {
      if (url.includes("request.json")) {
        authorityCounter += 1;
        return {
          data: {
            data: {
              code: 100,
              authority: `A000000000000000000000000000${authorityCounter}`,
            },
          },
        };
      }
      if (url.includes("verify.json")) {
        return {
          data: {
            data: { code: 100, ref_id: 987654321 },
          },
        };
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
      DiscountModel.deleteMany({}),
      InteractionModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    const admin = await UserModel.create({
      phoneNumber: "09128000001",
      password: "adminPassword123",
      firstName: "مدیر",
      lastName: "سفارشات",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    buyerUser = await UserModel.create({
      phoneNumber: "09128000002",
      password: "userPassword123",
      firstName: "الهه",
      lastName: "خریدار",
      role: "user",
      location: {
        type: "Point",
        coordinates: [51.389, 35.6892],
        address: "تهران، خیابان ولیعصر، پلاک ۲۰",
        city: "تهران",
        province: "تهران",
        postalCode: "1234567890",
      },
    });
    buyerToken = signToken(buyerUser._id);

    const cat = await CategoryModel.create({
      title: "کنسول بازی",
      slug: "gaming-consoles",
    });

    testProduct = await ProductModel.create({
      title: "پلی‌استیشن ۵ اسلیم",
      slug: "ps5-slim",
      description: "کنسول بازی سونی نسخه دیجیتال ۱ ترابایت",
      price: 30000000,
      stock: 5,
      categoryId: cat._id,
    });

    testDiscount = await DiscountModel.create({
      code: "GAMER1",
      type: "fixed",
      value: 1000000,
      minOrderAmount: 10000000,
      maxUses: 2,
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
      InteractionModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  describe("۱. ثبت سفارش (Checkout) و لغو سفارش پرداخت‌نشده همراه با برگشت موجودی", () => {
    let firstOrderId;

    it("باید وقتی سبد خرید خالی است به checkout خطای 400 بدهد", async () => {
      const res = await request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${buyerToken}`)
        .send({ shippingType: "normal" });

      assert.equal(res.statusCode, 400);
      assert.ok(res.body.message.includes("خالی"));
    });

    it("باید سفارش را ثبت کند، موجودی محصول و ظرفیت تخفیف را رزرو کند و لینک پرداخت بدهد (200)", async () => {
      await request(app)
        .post("/api/cart")
        .set("Authorization", `Bearer ${buyerToken}`)
        .send({ productId: testProduct._id.toString(), quantity: 2 });

      await request(app)
        .post("/api/cart/discount")
        .set("Authorization", `Bearer ${buyerToken}`)
        .send({ code: "GAMER1" });

      const res = await request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${buyerToken}`)
        .send({ shippingType: "normal" });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.finalAmount, 59035000);
      assert.equal(res.body.data.shippingCost, 35000);
      assert.ok(res.body.data.paymentUrl.includes("StartPay"));
      firstOrderId = res.body.data.orderId;

      const prodAfter = await ProductModel.findById(testProduct._id);
      assert.equal(prodAfter.stock, 3);

      const discAfter = await DiscountModel.findById(testDiscount._id);
      assert.equal(discAfter.usedCount, 1);
    });

    it("باید با لغو سفارش توسط کاربر (PATCH /my-orders/:id/cancel)، موجودی انبار و ظرفیت کد تخفیف را آزاد کند", async () => {
      const cancelRes = await request(app)
        .patch(`/api/orders/my-orders/${firstOrderId}/cancel`)
        .set("Authorization", `Bearer ${buyerToken}`);

      assert.equal(cancelRes.statusCode, 200);
      assert.equal(cancelRes.body.data.status, "cancelled");
      assert.equal(cancelRes.body.data.paymentStatus, "failed");

      const prodRestored = await ProductModel.findById(testProduct._id);
      assert.equal(prodRestored.stock, 5);

      const discRestored = await DiscountModel.findById(testDiscount._id);
      assert.equal(discRestored.usedCount, 0);
    });
  });

  describe("۲. جریان کامل پرداخت موفق (Payment Verify) و چرخه ارسال سفارش توسط ادمین", () => {
    let paidOrderId;
    let paymentAuthority;

    it("باید سفارش جدید بسازد و با تایید درگاه پرداخت (GET /api/payment/verify?Status=OK) سفارش را processing، سبد را خالی و تعامل purchase را ثبت کند", async () => {
      const checkoutRes = await request(app)
        .post("/api/orders/checkout")
        .set("Authorization", `Bearer ${buyerToken}`)
        .send({ shippingType: "express" });

      assert.equal(checkoutRes.statusCode, 200);
      paidOrderId = checkoutRes.body.data.orderId;
      paymentAuthority = checkoutRes.body.data.paymentUrl.split("/").pop();

      const verifyRes = await request(app).get(
        `/api/payment/verify?Authority=${paymentAuthority}&Status=OK`,
      );

      assert.equal(verifyRes.statusCode, 200);
      assert.equal(verifyRes.body.data.orderId, paidOrderId);
      assert.equal(verifyRes.body.data.refId, "987654321");

      // ۱. سبد خرید کاربر باید خودکار خالی شده باشد
      const cartRes = await request(app)
        .get("/api/cart")
        .set("Authorization", `Bearer ${buyerToken}`);
      assert.equal(cartRes.body.data.items.length, 0);

      // ۲. وضعیت سفارش باید processing و paymentStatus برابر success شده باشد
      const myOrder = await request(app)
        .get(`/api/orders/my-orders/${paidOrderId}`)
        .set("Authorization", `Bearer ${buyerToken}`);
      assert.equal(myOrder.statusCode, 200);
      assert.equal(myOrder.body.data.status, "processing");
      assert.equal(myOrder.body.data.paymentStatus, "success");

      // ۳. بررسی اثر جانبی: ثبت خودکار تعامل purchase (با وزن 5) و افزایش purchaseCount
      const purchaseInteraction = await waitFor(() =>
        InteractionModel.findOne({
          userId: buyerUser._id,
          productId: testProduct._id,
          action: "purchase",
        }),
      );
      assert.equal(purchaseInteraction.weight, 5);

      const updatedProd = await waitFor(async () => {
        const p = await ProductModel.findById(testProduct._id);
        return p.purchaseCount === 2 ? p : null;
      });
      assert.equal(updatedProd.purchaseCount, 2);
    });

    it("باید از لغو سفارش پرداخت‌شده جلوگیری کند (409) و چرخه وضعیت ادمین (shipped <- delivered) را اجرا کند", async () => {
      const tryCancel = await request(app)
        .patch(`/api/orders/my-orders/${paidOrderId}/cancel`)
        .set("Authorization", `Bearer ${buyerToken}`);
      assert.equal(tryCancel.statusCode, 409);

      const invalidJump = await request(app)
        .patch(`/api/orders/admin/${paidOrderId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "delivered" });
      assert.equal(invalidJump.statusCode, 409);

      const shipRes = await request(app)
        .patch(`/api/orders/admin/${paidOrderId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "shipped" });
      assert.equal(shipRes.statusCode, 200);
      assert.equal(shipRes.body.data.status, "shipped");

      const deliverRes = await request(app)
        .patch(`/api/orders/admin/${paidOrderId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "delivered" });
      assert.equal(deliverRes.statusCode, 200);
      assert.equal(deliverRes.body.data.status, "delivered");

      const myPayments = await request(app)
        .get("/api/payment/my-payments?status=success")
        .set("Authorization", `Bearer ${buyerToken}`);
      assert.equal(myPayments.statusCode, 200);
      assert.equal(myPayments.body.data.length, 1);

      const adminPayments = await request(app)
        .get("/api/payment/admin/all")
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(adminPayments.statusCode, 200);
      assert.ok(adminPayments.body.data[0].user);
    });
  });
});
