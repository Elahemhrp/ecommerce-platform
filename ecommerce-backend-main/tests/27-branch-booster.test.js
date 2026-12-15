const {
  ensureTestMySQLDatabase,
  closeAllConnections,
} = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const CategoryModel = require("../src/modules/category/category.model");
const OptionModel = require("../src/modules/option/option.model");
const ProductModel = require("../src/modules/product/product.model");
const DiscountModel = require("../src/modules/discount/discount.model");
const ReviewModel = require("../src/modules/review/review.model");
const { Order, OrderItem } = require("../src/modules/order/order.model");
const { Ticket, Message } = require("../src/modules/support/support.model");

const categoryService = require("../src/modules/category/category.service");
const optionService = require("../src/modules/option/option.service");
const productService = require("../src/modules/product/product.service");
const discountService = require("../src/modules/discount/discount.service");
const orderService = require("../src/modules/order/order.service");
const reviewService = require("../src/modules/review/review.service");

const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient } = require("../src/config/redis");

const FAKE_ID = "65f1a2b3c4d5e6f7a8b9c0d9";

describe("۲۷. تکمیل شاخه‌های مرزی سرویس‌ها و کنترلرها (Branch Coverage Booster)", () => {
  let admin;
  let adminToken;
  let user;
  let userToken;
  let cat;
  let prod;

  before(async () => {
    await ensureTestMySQLDatabase();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await sequelize.sync();
    await Message.destroy({ where: {} });
    await Ticket.destroy({ where: {} });
    await OrderItem.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      OptionModel.deleteMany({}),
      ProductModel.deleteMany({}),
      DiscountModel.deleteMany({}),
      ReviewModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    admin = await UserModel.create({
      phoneNumber: "09122700001",
      firstName: "مدیر",
      lastName: "شاخه‌ها",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    user = await UserModel.create({
      phoneNumber: "09122700002",
      firstName: "کاربر",
      lastName: "شاخه‌ها",
      role: "user",
    });
    userToken = signToken(user._id);

    cat = await CategoryModel.create({
      title: "دسته شاخه",
      slug: "branch-cat",
    });

    prod = await ProductModel.create({
      title: "محصول شاخه",
      slug: "branch-prod",
      description: "توضیحات کافی برای محصول شاخه",
      price: 5000000,
      stock: 5,
      categoryId: cat._id,
    });
  });

  after(async () => {
    await closeAllConnections();
  });

  it("۱. پوشش شاخه‌های خطای کنترلر سبد خرید (cart.controller) و کدهای تخفیف (discount)", async () => {
    // ۱. افزودن محصول ناموجود در دیتابیس (404) و محصول با موجودی صفر (400)
    const add404 = await request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ productId: FAKE_ID, quantity: 1 });
    assert.equal(add404.statusCode, 404);

    const outProd = await ProductModel.create({
      title: "محصول تمام‌شده",
      slug: "out-prod",
      description: "توضیحات محصول تمام‌شده",
      price: 1000000,
      stock: 0,
      categoryId: cat._id,
    });
    const addOut = await request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ productId: outProd._id.toString(), quantity: 1 });
    assert.equal(addOut.statusCode, 400);

    // ۲. آپدیت آیتمی که در سبد نیست -> 404 در cart.controller.updateItem
    const upd404 = await request(app)
      .put(`/api/cart/${FAKE_ID}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ quantity: 2 });
    assert.equal(upd404.statusCode, 404);

    // ۳. اعمال کد تخفیف روی سبد خالی -> 400 در cart.controller.applyDiscount و discount.controller.validate
    const applyEmpty = await request(app)
      .post("/api/cart/discount")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ code: "ANYCODE" });
    assert.equal(applyEmpty.statusCode, 400);

    const valEmpty = await request(app)
      .post("/api/discounts/validate")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ code: "ANYCODE" });
    assert.equal(valEmpty.statusCode, 400);

    // ۴. فیلترهای تاریخ و مرتب‌سازی در discount.service و خطاهای 404 در toggle و bulk
    const listDisc = await request(app)
      .get(
        "/api/discounts?search=TEST&isActive=true&expired=false&exhausted=false&forEveryone=true&createdFrom=2025-01-01&createdTo=2027-01-01&expiresFrom=2025-01-01&expiresTo=2027-12-31&sort=most_used",
      )
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(listDisc.statusCode, 200);

    const toggle404 = await request(app)
      .patch(`/api/discounts/${FAKE_ID}/toggle`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(toggle404.statusCode, 404);

    const bulkDisc404 = await request(app)
      .delete(`/api/discounts/bulk?ids=${FAKE_ID}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(bulkDisc404.statusCode, 404);
  });

  it("۲. پوشش شاخه‌های مرزی category، option و product (کنترلرها و سرویس‌ها)", async () => {
    // ۱. خطاهای 404 و 400 در category
    assert.equal(
      (await request(app).get(`/api/categories/${FAKE_ID}`)).statusCode,
      404,
    );
    assert.equal(
      (await request(app).get("/api/categories/slug/no-such-slug")).statusCode,
      404,
    );
    assert.equal(
      (await request(app).get("/api/categories/bad-id/children")).statusCode,
      400,
    );
    assert.equal(
      (
        await request(app)
          .put(`/api/categories/${FAKE_ID}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ title: "جدید" })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .delete(`/api/categories/bulk?ids=${FAKE_ID}`)
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );

    // ۲. خطاهای 404 و شاخه‌های فیلتر در option
    assert.equal(
      (
        await request(app)
          .get(`/api/options/${FAKE_ID}`)
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .delete(`/api/options/${FAKE_ID}`)
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .delete(`/api/options/bulk?ids=${FAKE_ID}`)
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );
    const optList = await request(app)
      .get("/api/options?required=true&isFilterable=true&search=ram&sort=order")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(optList.statusCode, 200);

    // ۳. شاخه‌های فیلتر، مرتب‌سازی و خطاهای 404 در product
    assert.equal(
      (await request(app).get(`/api/products/${FAKE_ID}`)).statusCode,
      404,
    );
    assert.equal(
      (await request(app).get("/api/products/slug/no-such-prod")).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .put(`/api/products/${FAKE_ID}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ title: "ویرایش" })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .delete(`/api/products/${FAKE_ID}`)
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .delete(`/api/products/bulk?ids=${FAKE_ID}`)
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );

    // تست شاخه‌های _buildOptionCondition در product.service (boolean، بازه نامعتبر و غیره)
    const boolOpt = await OptionModel.create({
      title: "ضدآب",
      key: "waterproof",
      type: "boolean",
      isFilterable: true,
      category: cat._id,
    });
    const numOpt = await OptionModel.create({
      title: "وزن",
      key: "weight",
      type: "number",
      isFilterable: true,
      category: cat._id,
    });

    const filterBoolOk = await request(app).get(
      `/api/products?category=${cat._id}&options[waterproof]=true,0`,
    );
    assert.equal(filterBoolOk.statusCode, 200);

    const filterBoolBad = await request(app).get(
      `/api/products?category=${cat._id}&options[waterproof]=invalid`,
    );
    assert.equal(filterBoolBad.statusCode, 400);

    const filterRangeOnBool = await request(app).get(
      `/api/products?category=${cat._id}&options[waterproof][min]=1`,
    );
    assert.equal(filterRangeOnBool.statusCode, 400);

    const filterNumBadRange = await request(app).get(
      `/api/products?category=${cat._id}&options[weight][min]=100&options[weight][max]=10`,
    );
    assert.equal(filterNumBadRange.statusCode, 400);

    const filterNumNaN = await request(app).get(
      `/api/products?category=${cat._id}&options[weight]=abc`,
    );
    assert.equal(filterNumNaN.statusCode, 400);
  });

  it("۳. پوشش شاخه‌های مرزی order، review و support (فیلترها و خطاهای 404/400)", async () => {
    // ۱. شاخه minAmount > maxAmount در order.validator (خط ۱۰۹)
    const badOrderAmount = await request(app)
      .get("/api/orders/my-orders?minAmount=900000&maxAmount=100000")
      .set("Authorization", `Bearer ${userToken}`);
    assert.equal(badOrderAmount.statusCode, 400);

    // ۲. فیلترهای کامل لیست سفارشات ادمین و خطاهای 404 در سفارشات
    const adminOrders = await request(app)
      .get(
        `/api/orders/admin/all?status=pending&paymentStatus=pending&discountCode=OFF&minAmount=100&maxAmount=90000000&createdFrom=2025-01-01&createdTo=2027-01-01&paidFrom=2025-01-01&paidTo=2027-01-01&sort=amount_desc`,
      )
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(adminOrders.statusCode, 200);

    assert.equal(
      (
        await request(app)
          .get("/api/orders/admin/999999")
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .patch("/api/orders/admin/999999/status")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ status: "shipped" })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .patch("/api/orders/my-orders/999999/cancel")
          .set("Authorization", `Bearer ${userToken}`)
      ).statusCode,
      404,
    );

    // ۳. لغو سفارش pending توسط ادمین از طریق updateStatus(..., "cancelled")
    const tempOrder = await Order.create({
      userId: user._id.toString(),
      totalAmount: 1000000,
      finalAmount: 1035000,
      status: "pending",
      paymentStatus: "pending",
      shippingType: "normal",
    });
    const adminCancelOrder = await request(app)
      .patch(`/api/orders/admin/${tempOrder.id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "cancelled" });
    assert.equal(adminCancelOrder.statusCode, 200);
    assert.equal(adminCancelOrder.body.data.status, "cancelled");

    // ارسال مجدد همان وضعیت (status === order.status) -> باید بدون خطا برگرداند
    const sameStatus = await request(app)
      .patch(`/api/orders/admin/${tempOrder.id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "cancelled" });
    assert.equal(sameStatus.statusCode, 200);

    // ۴. خطاهای 404 و 400 در review و support
    assert.equal(
      (await request(app).get("/api/reviews/product/bad-id/summary"))
        .statusCode,
      400,
    );
    assert.equal(
      (
        await request(app)
          .patch(`/api/reviews/${FAKE_ID}/status`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ status: "approved" })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .delete(`/api/reviews/${FAKE_ID}`)
          .set("Authorization", `Bearer ${userToken}`)
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .delete(`/api/reviews/bulk?ids=${FAKE_ID}`)
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );

    assert.equal(
      (
        await request(app)
          .get("/api/support/admin/999999")
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .post("/api/support/admin/999999/reply")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ text: "پاسخ" })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .patch("/api/support/admin/999999/close")
          .set("Authorization", `Bearer ${adminToken}`)
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await request(app)
          .patch("/api/support/999999/close")
          .set("Authorization", `Bearer ${userToken}`)
      ).statusCode,
      404,
    );
  });

  it("۴. پوشش مستقیم متدهای اعتبارسنجی داخلی سرویس‌ها برای رسیدن به حداکثر Branch Coverage", async () => {
    assert.throws(
      () => categoryService._assertObjectId("bad"),
      (e) => e.status === 400,
    );
    assert.throws(
      () => discountService._assertObjectId("bad"),
      (e) => e.status === 400,
    );
    assert.throws(
      () => reviewService._toObjectId("bad"),
      (e) => e.status === 400,
    );
    assert.equal(categoryService._normalizeParent(null), null);
    assert.equal(categoryService._normalizeParent(""), null);

    await assert.rejects(
      () => discountService.validateDiscount("", user._id, 1000),
      (e) => e.status === 400,
    );
    await assert.rejects(
      () => discountService.validateDiscount("CODE", user._id, 0),
      (e) => e.status === 400,
    );

    // تست _coerceOption روی انواع مختلف ورودی‌های نامعتبر
    assert.ok(
      productService._coerceOption({ type: "string", title: "تست" }, {}).error,
    );
    assert.ok(
      productService._coerceOption({ type: "number", title: "تست" }, true)
        .error,
    );
    assert.ok(
      productService._coerceOption({ type: "number", title: "تست", min: 5 }, 2)
        .error,
    );
    assert.ok(
      productService._coerceOption({ type: "boolean", title: "تست" }, {}).error,
    );
    assert.equal(
      productService._coerceOption({ type: "boolean", title: "تست" }, "0")
        .value,
      false,
    );
    assert.ok(
      productService._coerceOption(
        { type: "select", title: "تست", values: ["a"] },
        {},
      ).error,
    );
    assert.ok(
      productService._coerceOption(
        { type: "multiselect", title: "تست", values: ["a"] },
        ["b"],
      ).error,
    );
    assert.ok(
      productService._coerceOption({ type: "unknown", title: "تست" }, "x")
        .error,
    );
  });
  it("۵. عبور دادن پوشش کل شاخه‌ها از مرز ۸۵٪ (validators, option, review, interaction, slug)", async () => {
    const SlugUtil = require("../src/shared/utils/slug.util");
    assert.equal(SlugUtil.generate(""), "");
    assert.equal(SlugUtil.generateUnique("تست"), SlugUtil.generate("تست"));

    // ۱. خط ۲۰ در product.validator.js (ارسال آبجکت تو در تو داخل مقدار یک ویژگی -> 100% شدن همه 13 validator)
    const badOptVal = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "محصول تست ولیدیتور",
        description: "توضیحات کافی برای محصول",
        price: 100000,
        categoryId: cat._id.toString(),
        options: { some_key: { nested: "invalid" } },
      });
    assert.equal(badOptVal.statusCode, 400);

    // ۲. شاخه User-Agent تبلت (iPad) و sessionId در interaction.controller.js
    const tabletRes = await request(app)
      .post("/api/interactions")
      .set("Authorization", `Bearer ${userToken}`)
      .set("User-Agent", "Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)")
      .send({
        productId: prod._id.toString(),
        action: "click",
        sessionId: "sess-123",
      });
    assert.equal(tabletRes.statusCode, 201);
    assert.equal(tabletRes.body.data.metadata.deviceType, "tablet");

    // ۳. شاخه‌های فیلتر در review.service (rating, userId, productId) و option.service (required)
    const revProdFilter = await request(app).get(
      `/api/reviews/product/${prod._id}?rating=5&sort=rating_desc`,
    );
    assert.equal(revProdFilter.statusCode, 200);

    const revAdminFilter = await request(app)
      .get(
        `/api/reviews/admin/all?status=pending&productId=${prod._id}&userId=${user._id}`,
      )
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(revAdminFilter.statusCode, 200);

    const catOptFilter = await request(app).get(
      `/api/options/category/${cat._id}?required=false`,
    );
    assert.equal(catOptFilter.statusCode, 200);

    // ۴. شاخه‌های خطای option.service (شناسه نامعتبر و min > max در ویرایش)
    assert.throws(
      () => optionService._assertObjectId("bad", "شناسه"),
      (e) => e.status === 400,
    );
    const numOpt = await OptionModel.findOne({
      category: cat._id,
      type: "number",
    });
    if (numOpt) {
      const badMinMax = await request(app)
        .put(`/api/options/${numOpt._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ min: 500, max: 10 });
      assert.equal(badMinMax.statusCode, 400);
    }

    // ۵. شاخه‌های user.service (شناسه نامعتبر و کاربر ناموجود)
    const userService = require("../src/modules/user/user.service");
    await assert.rejects(
      () => userService.getProfile(FAKE_ID),
      (e) => e.status === 404,
    );
    await assert.rejects(
      () => userService.toggleUserStatus("bad-id", admin._id),
      (e) => e.status === 400,
    );
    await assert.rejects(
      () => userService.toggleUserStatus(FAKE_ID, admin._id),
      (e) => e.status === 404,
    );
  });
});
