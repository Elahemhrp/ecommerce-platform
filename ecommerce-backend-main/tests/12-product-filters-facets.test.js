const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const CategoryModel = require("../src/modules/category/category.model");
const OptionModel = require("../src/modules/option/option.model");
const ProductModel = require("../src/modules/product/product.model");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۱۲. تست پیشرفته فیلترهای پویا، Facet Aggregation و تغییر اسلاگ محصولات", () => {
  let adminToken;
  let laptopCat;
  let bookCat;
  let p1;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      OptionModel.deleteMany({}),
      ProductModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    const admin = await UserModel.create({
      phoneNumber: "09121200001",
      password: "adminPassword123",
      firstName: "مدیر",
      lastName: "فیلترها",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    laptopCat = await CategoryModel.create({
      title: "لپ‌تاپ مهندسی",
      slug: "engineering-laptops",
    });

    bookCat = await CategoryModel.create({
      title: "کتاب تخصصی",
      slug: "technical-books",
    });

    await OptionModel.create([
      {
        title: "حافظه رم",
        key: "ram",
        type: "number",
        unit: "GB",
        min: 4,
        max: 128,
        required: true,
        isFilterable: true,
        category: laptopCat._id,
      },
      {
        title: "رنگ بدنه",
        key: "color",
        type: "multiselect",
        values: ["نقره‌ای", "خاکستری", "مشکی"],
        isFilterable: true,
        category: laptopCat._id,
      },
      {
        title: "سری پردازنده",
        key: "cpu_series",
        type: "string",
        isFilterable: false, // غیرقابل فیلتر!
        category: laptopCat._id,
      },
      {
        title: "تعداد صفحات",
        key: "pages",
        type: "number",
        required: true,
        isFilterable: true,
        category: bookCat._id,
      },
    ]);

    p1 = await ProductModel.create({
      title: "لپ‌تاپ لنوو مدل ThinkPad",
      slug: "lenovo-thinkpad",
      description: "لپ‌تاپ صنعتی مقاوم با کیبورد عالی",
      price: 50000000,
      stock: 4,
      tags: ["lenovo", "business"],
      categoryId: laptopCat._id,
      options: { ram: 16, color: ["مشکی", "نقره‌ای"], cpu_series: "Core i7" },
    });

    await ProductModel.create({
      title: "لپ‌تاپ ایسوس مدل ROG",
      slug: "asus-rog",
      description: "لپ‌تاپ گیمینگ قدرتمند",
      price: 90000000,
      stock: 0,
      tags: ["asus", "gaming"],
      categoryId: laptopCat._id,
      options: { ram: 32, color: ["مشکی"], cpu_series: "Core i9" },
    });
  });

  after(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      OptionModel.deleteMany({}),
      ProductModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  it("باید در GET /api/products/filters محدوده قیمت، تعداد موجود و توزیع دقیق مقادیر ویژگی‌ها را برگرداند", async () => {
    const res = await request(app).get(
      `/api/products/filters?category=${laptopCat._id}`,
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.totalProducts, 2);
    assert.equal(res.body.data.inStockCount, 1);
    assert.deepEqual(res.body.data.price, { min: 50000000, max: 90000000 });

    const ramFacet = res.body.data.options.find((o) => o.key === "ram");
    assert.equal(ramFacet.min, 16);
    assert.equal(ramFacet.max, 32);

    const colorFacet = res.body.data.options.find((o) => o.key === "color");
    const blackCount = colorFacet.values.find((v) => v.value === "مشکی").count;
    assert.equal(blackCount, 2);
  });

  it("باید فیلتر بازه‌ای ویژگی عددی (options[ram][min] & max) و فیلتر تگ‌ها را اعمال کند", async () => {
    const res = await request(app).get(
      `/api/products?category=${laptopCat._id}&options[ram][min]=8&options[ram][max]=20&tags=business,gaming`,
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0]._id, p1._id.toString());
  });

  it("باید به فیلتر کردن ویژگی بدون ارسال category یا ویژگی غیرقابل فیلتر (isFilterable: false) خطای 400 بدهد", async () => {
    const noCat = await request(app).get("/api/products?options[ram]=16");
    assert.equal(noCat.statusCode, 400);

    const notFilterable = await request(app).get(
      `/api/products?category=${laptopCat._id}&options[cpu_series]=Core i7`,
    );
    assert.equal(notFilterable.statusCode, 400);
  });

  it("باید با تغییر عنوان محصول، اسلاگ جدید بسازد و اسلاگ قبلی را در previousSlugs ذخیره کند", async () => {
    const oldSlug = p1.slug;
    const res = await request(app)
      .put(`/api/products/${p1._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ title: "لپ‌تاپ لنوو تینک‌پد کربن" });

    assert.equal(res.statusCode, 200);
    assert.notEqual(res.body.data.slug, oldSlug);
    assert.ok(res.body.data.previousSlugs.includes(oldSlug));
  });

  it("باید هنگام تغییر categoryId محصول بدون ارسال options جدیدِ منطبق با دسته مقصد، خطای 400 بدهد", async () => {
    const res = await request(app)
      .put(`/api/products/${p1._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ categoryId: bookCat._id.toString() });

    assert.equal(res.statusCode, 400);
    assert.ok(res.body.message.includes("با تغییر دسته‌بندی"));
  });
});
