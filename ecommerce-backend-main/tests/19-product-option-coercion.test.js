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

describe("۱۹. تست تبدیل نوع ویژگی‌ها (Persian Digits & Boolean Coercion) و اتمیک بودن Bulk Product", () => {
  let adminToken;
  let cat;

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
      phoneNumber: "09121900001",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    cat = await CategoryModel.create({
      title: "قطعات کامپیوتر",
      slug: "pc-parts",
    });

    await OptionModel.create([
      {
        title: "وزن",
        key: "weight",
        type: "number",
        min: 0.1,
        max: 10,
        required: true,
        isFilterable: true,
        category: cat._id,
      },
      {
        title: "نورپردازی RGB",
        key: "has_rgb",
        type: "boolean",
        required: true,
        isFilterable: true,
        category: cat._id,
      },
      {
        title: "پورت‌ها",
        key: "ports",
        type: "multiselect",
        values: ["HDMI", "DisplayPort", "USB-C"],
        isFilterable: true,
        category: cat._id,
      },
    ]);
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

  it("باید ارقام فارسی و ممیز فارسی («۱٫۵») را به عدد 1.5 و رشته «1» را به بولین true تبدیل کند (201)", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "کارت گرافیک RTX 4070",
        description: "کارت گرافیک ایسوس ۱۲ گیگابایت",
        price: 42000000,
        stock: 5,
        categoryId: cat._id.toString(),
        options: {
          weight: "۱٫۵", // ارقام فارسی با ممیز فارسی
          has_rgb: "1", // رشته "1" باید به true تبدیل شود
          ports: ["HDMI", "DisplayPort", "HDMI"], // تکراری‌ها باید یکتا شوند
        },
      });

    assert.equal(res.statusCode, 201);
    assert.strictEqual(res.body.data.options.weight, 1.5);
    assert.strictEqual(res.body.data.options.has_rgb, true);
    assert.deepEqual(res.body.data.options.ports, ["HDMI", "DisplayPort"]);
  });

  it("باید به ارسال کلید ویژگی ناشناخته که برای آن دسته‌بندی تعریف نشده خطای 400 بدهد", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "کارت گرافیک تست خطا",
        description: "توضیحات کارت گرافیک تست",
        price: 30000000,
        categoryId: cat._id.toString(),
        options: {
          weight: 2,
          has_rgb: false,
          unknown_option: "value", // کلید تعریف‌نشده
        },
      });

    assert.equal(res.statusCode, 400);
    assert.ok(res.body.message.includes("unknown_option"));
  });

  it("باید در POST /api/products/bulk اگر یک ردیف ویژگی نامعتبر داشت، هیچ محصولی را نسازد و شماره ردیف خطا را بگوید", async () => {
    const res = await request(app)
      .post("/api/products/bulk")
      .set("Authorization", `Bearer ${adminToken}`)
      .send([
        {
          title: "مادربرد ایسوس سالم",
          description: "توضیحات مادربرد ایسوس",
          price: 15000000,
          categoryId: cat._id.toString(),
          options: { weight: 1.2, has_rgb: true },
        },
        {
          title: "مادربرد گیگابایت معیوب",
          description: "توضیحات مادربرد گیگابایت",
          price: 14000000,
          categoryId: cat._id.toString(),
          options: { weight: 99, has_rgb: "not-a-bool" }, // خارج از سقف 10 و بولین نامعتبر
        },
      ]);

    assert.equal(res.statusCode, 400);
    assert.ok(res.body.message.includes("ردیف 2"));

    // ردیف اول هم نباید ذخیره شده باشد
    const saved = await ProductModel.findOne({ title: "مادربرد ایسوس سالم" });
    assert.equal(saved, null);
  });
});
