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

describe("۴. تست جامع ماژول ویژگی‌ها (Option Module)", () => {
  let adminUser;
  let adminToken;
  let normalUser;
  let userToken;

  let digitalCat;
  let mobileCat;
  let fashionCat;

  let brandOption;
  let ramOption;
  let colorOption;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      OptionModel.deleteMany({}),
      ProductModel.deleteMany({}),
    ]);

    adminUser = await UserModel.create({
      phoneNumber: "09124000001",
      password: "adminPassword123",
      firstName: "مدیر",
      lastName: "ویژگی‌ها",
      role: "admin",
    });
    adminToken = signToken(adminUser._id);

    normalUser = await UserModel.create({
      phoneNumber: "09124000002",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "عادی",
      role: "user",
    });
    userToken = signToken(normalUser._id);

    // ساخت درخت دسته‌بندی: کالای دیجیتال <- گوشی موبایل + دسته مستقل پوشاک
    digitalCat = await CategoryModel.create({
      title: "کالای دیجیتال",
      slug: "digital",
      order: 1,
    });
    mobileCat = await CategoryModel.create({
      title: "گوشی موبایل",
      slug: "mobile",
      parent: digitalCat._id,
      order: 1,
    });
    fashionCat = await CategoryModel.create({
      title: "پوشاک",
      slug: "fashion",
      order: 2,
    });
  });

  after(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      OptionModel.deleteMany({}),
      ProductModel.deleteMany({}),
    ]);
    await closeAllConnections();
  });

  // =========================================================================
  // بخش اول: ایجاد ویژگی تکی (POST /api/options)
  // =========================================================================
  describe("POST /api/options", () => {
    it("باید بدون توکن خطای 401 و برای کاربر عادی خطای 403 بدهد", async () => {
      const noAuth = await request(app).post("/api/options").send({});
      assert.equal(noAuth.statusCode, 401);

      const forbidden = await request(app)
        .post("/api/options")
        .set("Authorization", `Bearer ${userToken}`)
        .send({});
      assert.equal(forbidden.statusCode, 403);
    });

    it("باید به کلید نامعتبر، نوع select بدون values، یا min بیشتر از max خطای 400 بدهد", async () => {
      // ۱. کلید شروع‌شده با عدد
      const badKey = await request(app)
        .post("/api/options")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "رم",
          key: "1ram",
          type: "number",
          category: mobileCat._id.toString(),
        });
      assert.equal(badKey.statusCode, 400);

      // ۲. نوع select بدون values
      const noValues = await request(app)
        .post("/api/options")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "رنگ",
          key: "color",
          type: "select",
          category: mobileCat._id.toString(),
        });
      assert.equal(noValues.statusCode, 400);

      // ۳. min بیشتر از max
      const badRange = await request(app)
        .post("/api/options")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "حافظه",
          key: "storage",
          type: "number",
          min: 512,
          max: 128,
          category: mobileCat._id.toString(),
        });
      assert.equal(badRange.statusCode, 400);
    });

    it("باید وقتی دسته‌بندی وجود ندارد خطای 404 بدهد", async () => {
      const fakeId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .post("/api/options")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "گارانتی",
          key: "warranty",
          type: "boolean",
          category: fakeId,
        });

      assert.equal(res.statusCode, 404);
    });

    it("باید ویژگی روی دسته والد بسازد و فیلدهای غیرمرتبط با نوع را پاک کند (201)", async () => {
      const res = await request(app)
        .post("/api/options")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "برند سازنده",
          key: "BRAND", // باید lowercase شود
          type: "string",
          unit: "GB", // چون string است باید حذف شود
          min: 1, // چون string است باید حذف شود
          required: true,
          isFilterable: true,
          order: 1,
          category: digitalCat._id.toString(),
        });

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.data.key, "brand");
      assert.equal(res.body.data.unit, undefined);
      assert.equal(res.body.data.min, undefined);
      brandOption = res.body.data;
    });

    it("باید از ثبت کلید تکراری در همان دسته یا در زیردسته/والد آن جلوگیری کند (409)", async () => {
      // ۱. همان دسته
      const sameCat = await request(app)
        .post("/api/options")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "برند تکراری",
          key: "brand",
          type: "string",
          category: digitalCat._id.toString(),
        });
      assert.equal(sameCat.statusCode, 409);

      // ۲. زیردسته (mobileCat زیرمجموعه digitalCat است)
      const childConflict = await request(app)
        .post("/api/options")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "برند موبایل",
          key: "brand",
          type: "string",
          category: mobileCat._id.toString(),
        });
      assert.equal(childConflict.statusCode, 409);
      assert.ok(childConflict.body.message.includes("والد یا زیرمجموعه"));
    });

    it("باید اجازه دهد همان کلید در دسته‌بندی کاملاً مستقل (پوشاک) ثبت شود (201)", async () => {
      const res = await request(app)
        .post("/api/options")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "برند لباس",
          key: "brand",
          type: "string",
          category: fashionCat._id.toString(),
        });

      assert.equal(res.statusCode, 201);
    });
  });

  // =========================================================================
  // بخش دوم: ایجاد ویژگی گروهی (POST /api/options/bulk)
  // =========================================================================
  describe("POST /api/options/bulk", () => {
    it("باید وقتی دو ردیف در یک درخواست روی یک شاخه کلید یکسان دارند خطای 400 بدهد", async () => {
      const res = await request(app)
        .post("/api/options/bulk")
        .set("Authorization", `Bearer ${adminToken}`)
        .send([
          {
            title: "حافظه رم",
            key: "ram",
            type: "number",
            category: digitalCat._id.toString(),
          },
          {
            title: "رم موبایل",
            key: "ram",
            type: "number",
            category: mobileCat._id.toString(),
          },
        ]);

      assert.equal(res.statusCode, 400);
      assert.ok(res.body.message.includes("تداخل دارد"));
    });

    it("باید چندین ویژگی معتبر را یکجا ایجاد کند و مقادیر تکراری values را یکتا کند (201)", async () => {
      const res = await request(app)
        .post("/api/options/bulk")
        .set("Authorization", `Bearer ${adminToken}`)
        .send([
          {
            title: "حافظه رم",
            key: "ram",
            type: "number",
            unit: "GB",
            min: 2,
            max: 64,
            required: true,
            isFilterable: true,
            order: 1,
            category: mobileCat._id.toString(),
          },
          {
            title: "رنگ‌بندی",
            key: "color",
            type: "multiselect",
            values: ["مشکی", "سفید", "مشکی", "آبی"], // مشکی تکراری است
            isFilterable: true,
            order: 2,
            category: mobileCat._id.toString(),
          },
        ]);

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.data.length, 2);

      ramOption = res.body.data.find((o) => o.key === "ram");
      colorOption = res.body.data.find((o) => o.key === "color");
      assert.deepEqual(colorOption.values, ["مشکی", "سفید", "آبی"]);
    });
  });

  // =========================================================================
  // بخش سوم: دریافت ویژگی‌های دسته به همراه ارث‌بری و لیست ادمین (GET)
  // =========================================================================
  describe("GET /api/options/category/:categoryId & GET /api/options", () => {
    it("باید ویژگی‌های خود دسته و ویژگی‌های به ارث رسیده از والد را با فلگ inherited برگرداند", async () => {
      const res = await request(app).get(
        `/api/options/category/${mobileCat._id}?isFilterable=true`,
      );

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.meta.count, 3); // brand (از والد) + ram + color

      const inheritedBrand = res.body.data.find((o) => o.key === "brand");
      const ownRam = res.body.data.find((o) => o.key === "ram");

      assert.equal(inheritedBrand.inherited, true);
      assert.equal(ownRam.inherited, false);
    });

    it("باید لیست ویژگی‌ها را برای ادمین با فیلتر و صفحه‌بندی برگرداند و با ID تکی هم کار کند", async () => {
      const listRes = await request(app)
        .get(`/api/options?category=${mobileCat._id}&type=number`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(listRes.statusCode, 200);
      assert.equal(listRes.body.data.length, 1);
      assert.equal(listRes.body.data[0].key, "ram");
      assert.ok(listRes.body.pagination);

      const singleRes = await request(app)
        .get(`/api/options/${ramOption._id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(singleRes.statusCode, 200);
      assert.equal(singleRes.body.data.title, "حافظه رم");
    });
  });

  // =========================================================================
  // بخش چهارم: ویرایش ویژگی و محافظت از مقادیر در حال استفاده (PUT /api/options/:id)
  // =========================================================================
  describe("PUT /api/options/:id", () => {
    it("باید تلاش برای تغییر فیلدهای غیرقابل ویرایش (key, type, category) را با 400 رد کند", async () => {
      const res = await request(app)
        .put(`/api/options/${ramOption._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ key: "new_ram" });

      assert.equal(res.statusCode, 400);
      assert.ok(res.body.message.includes("قابل ویرایش نیست"));
    });

    it("باید وقتی مقدار حذف‌شده از values در محصولی استفاده شده خطای 409 بدهد", async () => {
      // ساخت محصولی که از رنگ «مشکی» استفاده می‌کند
      const prod = await ProductModel.create({
        title: "گوشی تست رنگ",
        slug: "test-color-phone",
        description: "توضیحات گوشی تست رنگ",
        price: 10000000,
        categoryId: mobileCat._id,
        options: { brand: "Samsung", ram: 8, color: ["مشکی"] },
      });

      // تلاش برای حذف «مشکی» از لیست مقادیر مجاز colorOption
      const res = await request(app)
        .put(`/api/options/${colorOption._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ values: ["سفید", "آبی"] });

      assert.equal(res.statusCode, 409);
      assert.ok(res.body.message.includes("استفاده شده‌اند"));

      // اما اضافه کردن رنگ جدید در حالی که «مشکی» حفظ شده باید 200 بدهد
      const validUpdate = await request(app)
        .put(`/api/options/${colorOption._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ values: ["مشکی", "سفید", "آبی", "طلایی"] });

      assert.equal(validUpdate.statusCode, 200);
      assert.equal(validUpdate.body.data.values.length, 4);

      await ProductModel.findByIdAndDelete(prod._id);
    });
  });

  // =========================================================================
  // بخش پنجم: حذف تکی و حذف گروهی دو مرحله‌ای (DELETE)
  // =========================================================================
  describe("DELETE /api/options/:id & DELETE /api/options/bulk", () => {
    let usedProduct;

    before(async () => {
      // محصولی در mobileCat که از brand (ارث‌بری شده از digitalCat) و ram استفاده می‌کند
      usedProduct = await ProductModel.create({
        title: "گوشی تست حذف ویژگی",
        slug: "test-delete-option-phone",
        description: "توضیحات گوشی تست حذف",
        price: 20000000,
        categoryId: mobileCat._id,
        options: { brand: "Apple", ram: 16 },
      });
    });

    it("باید از حذف ویژگی‌ای که روی محصولات (حتی در زیردسته‌ها) استفاده شده جلوگیری کند (409)", async () => {
      // brandOption روی digitalCat تعریف شده ولی محصول روی زیرمجموعه‌اش (mobileCat) است
      const res = await request(app)
        .delete(`/api/options/${brandOption._id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 409);
      assert.ok(res.body.message.includes("استفاده شده"));
    });

    it("باید ویژگی بدون استفاده را به صورت تکی با موفقیت حذف کند (204)", async () => {
      const fashionBrand = await OptionModel.findOne({
        category: fashionCat._id,
        key: "brand",
      });

      const res = await request(app)
        .delete(`/api/options/${fashionBrand._id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 204);
    });

    it("باید در حذف گروهی دو مرحله‌ای، ویژگی‌های استفاده‌نشده را حذف و استفاده‌شده‌ها را skip کند", async () => {
      // در دسته mobileCat: ویژگی ram استفاده شده، ولی ویژگی color در usedProduct استفاده نشده است
      const step1 = await request(app)
        .delete(`/api/options/bulk?all=true&category=${mobileCat._id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(step1.statusCode, 428);
      assert.equal(step1.body.data.count, 2); // ram و color
      const token = step1.body.meta.confirmationToken;

      const step2 = await request(app)
        .delete(
          `/api/options/bulk?all=true&category=${mobileCat._id}&confirmationToken=${encodeURIComponent(token)}`,
        )
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(step2.statusCode, 200);
      assert.equal(step2.body.data.deleted, 1); // color حذف شد
      assert.equal(step2.body.data.skipped.length, 1); // ram رد شد
      assert.ok(step2.body.data.skipped[0].title.includes("ram"));
    });
  });
});
