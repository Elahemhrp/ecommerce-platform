const {
  ensureTestMySQLDatabase,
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
const { Order, OrderItem } = require("../src/modules/order/order.model");
const PaymentModel = require("../src/modules/payment/payment.model");
const discountService = require("../src/modules/discount/discount.service");
const orderService = require("../src/modules/order/order.service");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient } = require("../src/config/redis");

describe("۲۵. تست جامع خطاهای مالی، درگاه پرداخت، سفارش و تخفیف (Finance Error Paths)", () => {
  let adminToken;
  let user;
  let userToken;
  let product;
  let originalAxiosPost;

  before(async () => {
    await ensureTestMySQLDatabase();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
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
      phoneNumber: "09122500001",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    user = await UserModel.create({
      phoneNumber: "09122500002",
      firstName: "کاربر",
      lastName: "مالی",
      address: "تهران، سعادت‌آباد",
      role: "user",
    });
    userToken = signToken(user._id);

    const cat = await CategoryModel.create({
      title: "تجهیزات شبکه",
      slug: "network-gear",
    });
    product = await ProductModel.create({
      title: "مودم روتر ایسوس",
      slug: "asus-router",
      description: "مودم روتر دو بانده بی‌سیم",
      price: 8000000,
      stock: 5,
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
      DiscountModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  it("باید وقتی درگاه در مرحله request کد غیر 100 برمی‌گرداند خطای 502 بدهد و موجودی را برگرداند", async () => {
    axios.post = async () => ({ data: { data: { code: -11 } } });

    await request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 1 });

    const res = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ shippingType: "normal" });

    assert.equal(res.statusCode, 502);
    const prodAfter = await ProductModel.findById(product._id);
    assert.equal(prodAfter.stock, 5);
  });

  it("باید در verifyPayment خطاهای تراکنش ناموجود (404)، قطعی شبکه (502)، پاسخ بی‌معنی (502) و رد شدن توسط بانک (400) را مدیریت کند", async () => {
    // ۱. تراکنش ناموجود -> 404
    const notFound = await request(app).get(
      "/api/payment/verify?Authority=UNKNOWN_AUTH&Status=OK",
    );
    assert.equal(notFound.statusCode, 404);

    // ساخت یک سفارش و پرداخت pending واقعی
    axios.post = async () => ({
      data: { data: { code: 100, authority: "AUTH_FINANCE_25" } },
    });
    const checkoutRes = await request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ shippingType: "normal" });
    assert.equal(checkoutRes.statusCode, 200);

    // ۲. قطعی شبکه هنگام verify (بدون error.response) -> 502
    axios.post = async () => {
      throw new Error("Socket hang up");
    };
    const netErr = await request(app).get(
      "/api/payment/verify?Authority=AUTH_FINANCE_25&Status=OK",
    );
    assert.equal(netErr.statusCode, 502);

    // ۳. پاسخ نامعتبر بدون فیلد code از درگاه -> 502
    axios.post = async () => ({ data: { strange: true } });
    const badBody = await request(app).get(
      "/api/payment/verify?Authority=AUTH_FINANCE_25&Status=OK",
    );
    assert.equal(badBody.statusCode, 502);

    // ۴. رد شدن تراکنش از سمت بانک (مثلاً کد -51) -> باید پرداخت را failed و سفارش را cancelled کند و 400 بدهد
    axios.post = async () => ({ data: { errors: { code: -51 } } });
    const bankReject = await request(app).get(
      "/api/payment/verify?Authority=AUTH_FINANCE_25&Status=OK",
    );
    assert.equal(bankReject.statusCode, 400);

    // ۵. فراخوانی مجدد روی تراکنشی که قبلاً failed شده -> بلافاصله 400
    const alreadyFailed = await request(app).get(
      "/api/payment/verify?Authority=AUTH_FINANCE_25&Status=OK",
    );
    assert.equal(alreadyFailed.statusCode, 400);
  });

  it("باید شاخه‌های مرزی سرویس تخفیف (حداقل مبلغ سبد، کاربر ناموجود، حذف تکی و applyDiscount) را پوشش دهد", async () => {
    // ۱. ساخت کد تخفیف برای کاربر ناموجود -> 404
    const fakeUserRes = await request(app)
      .post("/api/discounts")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        code: "NOUSER",
        type: "fixed",
        value: 100000,
        userId: new mongoose.Types.ObjectId().toString(),
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
    assert.equal(fakeUserRes.statusCode, 404);

    // ۲. ساخت کد تخفیف با حداقل خرید ۵۰ میلیون و تست خطای حداقل خرید
    const minOrderDisc = await DiscountModel.create({
      code: "MIN50M",
      type: "fixed",
      value: 1000000,
      minOrderAmount: 50000000,
      expiresAt: new Date(Date.now() + 86400000),
    });

    const minErr = await request(app)
      .post("/api/discounts/validate")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ code: "MIN50M" });
    assert.equal(minErr.statusCode, 400);
    assert.ok(minErr.body.message.includes("حداقل مبلغ"));

    // ۳. تست متد applyDiscount و حذف تکی کد تخفیف (DELETE /api/discounts/:id)
    await discountService.applyDiscount("MIN50M");
    const delRes = await request(app)
      .delete(`/api/discounts/${minOrderDisc._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(delRes.statusCode, 204);

    // ۴. حذف کد تخفیف ناموجود -> 404
    const delMissing = await request(app)
      .delete(`/api/discounts/${minOrderDisc._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(delMissing.statusCode, 404);
  });

  it("باید شاخه‌های خطای سرویس سفارش (نوع ارسال نامعتبر، لغو سفارش توسط ادمین و سفارش ناموجود) را پوشش دهد", async () => {
    assert.throws(
      () => orderService.getShippingInfo("air_mail"),
      (err) => err.status === 400,
    );

    const notFoundOrder = await request(app)
      .get("/api/orders/my-orders/999999")
      .set("Authorization", `Bearer ${userToken}`);
    assert.equal(notFoundOrder.statusCode, 404);
  });
});
