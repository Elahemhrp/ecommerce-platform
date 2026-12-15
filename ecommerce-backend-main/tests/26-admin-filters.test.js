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
const ProductModel = require("../src/modules/product/product.model");
const interactionService = require("../src/modules/interaction/interaction.service");
const recommendationService = require("../src/modules/recommendation/recommendation.service");
const hybridRecommender = require("../src/modules/recommendation/engines/hybrid");
const { orderedRange } = require("../src/shared/validators/common.validator");
const {
  compact,
  sequelizeDateRange,
} = require("../src/shared/utils/query.util");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");

describe("۲۶. تست شاخه‌های Validatorها، فیلترهای تاریخ ادمین و متدهای سرویس‌ها", () => {
  let adminToken;
  let user;
  let product;

  before(async () => {
    await ensureTestMySQLDatabase();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await sequelize.sync();
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
    ]);

    const admin = await UserModel.create({
      phoneNumber: "09122600001",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    user = await UserModel.create({
      phoneNumber: "09122600002",
      role: "user",
    });

    const cat = await CategoryModel.create({
      title: "دسته فیلتر",
      slug: "filter-cat",
    });
    product = await ProductModel.create({
      title: "محصول فیلتر",
      slug: "filter-prod",
      description: "توضیحات محصول فیلتر",
      price: 1000000,
      stock: 2,
      categoryId: cat._id,
    });
  });

  after(async () => {
    await closeAllConnections();
  });

  it("باید بازه‌های تاریخی معکوس (From > To) در تمام Validatorها با خطای 400 رد شوند", async () => {
    const endpoints = [
      "/api/categories/admin/all?createdFrom=2026-12-01&createdTo=2026-01-01",
      "/api/discounts?createdFrom=2026-12-01&createdTo=2026-01-01",
      "/api/discounts?expiresFrom=2026-12-01&expiresTo=2026-01-01",
      "/api/orders/admin/all?createdFrom=2026-12-01&createdTo=2026-01-01",
      "/api/orders/admin/all?paidFrom=2026-12-01&paidTo=2026-01-01",
      "/api/payment/admin/all?createdFrom=2026-12-01&createdTo=2026-01-01",
      "/api/products?createdFrom=2026-12-01&createdTo=2026-01-01",
      "/api/products?minPrice=5000&maxPrice=1000",
      "/api/reviews/admin/all?createdFrom=2026-12-01&createdTo=2026-01-01",
      "/api/support/admin/all?createdFrom=2026-12-01&createdTo=2026-01-01",
      "/api/users/admin/all?lastLoginFrom=2026-12-01&lastLoginTo=2026-01-01",
    ];

    for (const url of endpoints) {
      const res = await request(app)
        .get(url)
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(res.statusCode, 400, `Expected 400 for ${url}`);
    }
  });

  it("باید متدهای کمکی interactionService، recommendationService و hybridRecommender را کامل پوشش دهد", async () => {
    await interactionService.recordAction(user._id, product._id, "click");

    const prodInteractions = await interactionService.getProductInteractions(
      product._id,
      10,
    );
    assert.equal(prodInteractions.length, 1);

    const score = await interactionService.getUserProductScore(
      user._id,
      product._id,
    );
    assert.equal(score, 2);

    await recommendationService.invalidateCache(user._id.toString());

    hybridRecommender.adjustWeights(false);
    assert.deepEqual(hybridRecommender.weights, {
      collaborative: 0.2,
      contentBased: 0.8,
    });
    hybridRecommender.adjustWeights(true);
    assert.deepEqual(hybridRecommender.weights, {
      collaborative: 0.6,
      contentBased: 0.4,
    });

    // تست توابع کمکی orderedRange، compact و sequelizeDateRange
    const rangeCheck = orderedRange("min", "max", "خطای بازه");
    assert.deepEqual(rangeCheck({ min: 1, max: 5 }, {}), { min: 1, max: 5 });
    assert.equal(
      rangeCheck({ min: 10, max: 2 }, { message: (m) => m }),
      "خطای بازه",
    );
    assert.deepEqual(compact({ a: 1, b: undefined }), { a: 1 });
    assert.ok(sequelizeDateRange("2026-01-01", "2026-01-02"));
  });
});
