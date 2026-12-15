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

describe("۳. تست جامع ماژول دسته‌بندی‌ها (Category Module)", () => {
  let adminUser;
  let adminToken;
  let normalUser;
  let userToken;

  let rootCat;
  let childCat;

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
      phoneNumber: "09123000001",
      password: "adminPassword123",
      firstName: "مدیر",
      lastName: "دسته‌ها",
      role: "admin",
    });
    adminToken = signToken(adminUser._id);

    normalUser = await UserModel.create({
      phoneNumber: "09123000002",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "عادی",
      role: "user",
    });
    userToken = signToken(normalUser._id);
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
  // بخش اول: ایجاد دسته‌بندی تکی (POST /api/categories)
  // =========================================================================
  describe("POST /api/categories", () => {
    it("باید بدون توکن خطای 401 و برای کاربر عادی خطای 403 بدهد", async () => {
      const noAuth = await request(app)
        .post("/api/categories")
        .send({ title: "کالای دیجیتال" });
      assert.equal(noAuth.statusCode, 401);

      const forbidden = await request(app)
        .post("/api/categories")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ title: "کالای دیجیتال" });
      assert.equal(forbidden.statusCode, 403);
    });

    it("باید به عنوان کمتر از ۲ کاراکتر یا parent نامعتبر خطای 400 بدهد", async () => {
      const shortTitle = await request(app)
        .post("/api/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "آ" });
      assert.equal(shortTitle.statusCode, 400);

      const badParent = await request(app)
        .post("/api/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "موبایل", parent: "invalid-id" });
      assert.equal(badParent.statusCode, 400);
    });

    it("باید وقتی دسته‌بندی والد در دیتابیس وجود ندارد خطای 404 بدهد", async () => {
      const fakeId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .post("/api/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "موبایل", parent: fakeId });

      assert.equal(res.statusCode, 404);
    });

    it("باید دسته‌بندی ریشه و زیردسته را با موفقیت بسازد و اسلاگ یکتا تولید کند (201)", async () => {
      // ۱. ساخت دسته ریشه
      const rootRes = await request(app)
        .post("/api/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "کالای دیجیتال",
          description: "انواع تجهیزات الکترونیکی",
          order: 1,
          metaTitle: "خرید کالای دیجیتال",
        });

      assert.equal(rootRes.statusCode, 201);
      assert.equal(rootRes.body.data.title, "کالای دیجیتال");
      assert.equal(rootRes.body.data.parent, null);
      assert.ok(rootRes.body.data.slug);
      rootCat = rootRes.body.data;

      // ۲. ساخت زیردسته
      const childRes = await request(app)
        .post("/api/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "گوشی موبایل",
          parent: rootCat._id,
          order: 1,
        });

      assert.equal(childRes.statusCode, 201);
      assert.equal(childRes.body.data.parent, rootCat._id);
      childCat = childRes.body.data;
    });

    it("باید از ساخت دسته‌بندی با عنوان تکراری در همان سطح جلوگیری کند (409)", async () => {
      const dupRoot = await request(app)
        .post("/api/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "کالای دیجیتال" });
      assert.equal(dupRoot.statusCode, 409);

      const dupChild = await request(app)
        .post("/api/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "گوشی موبایل", parent: rootCat._id });
      assert.equal(dupChild.statusCode, 409);
    });

    it("باید اجازه دهد عنوان مشابه در سطح دیگر (زیرمجموعه دیگر) ساخته شود و اسلاگ -2 بگیرد (201)", async () => {
      const res = await request(app)
        .post("/api/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "گوشی موبایل", parent: null }); // در سطح ریشه

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.data.slug, `${childCat.slug}-2`);

      await CategoryModel.findByIdAndDelete(res.body.data._id);
    });
  });

  // =========================================================================
  // بخش دوم: ایجاد دسته‌بندی گروهی (POST /api/categories/bulk)
  // =========================================================================
  describe("POST /api/categories/bulk", () => {
    it("باید وقتی یکی از ردیف‌ها تکراری یا نامعتبر است کل درخواست را با 400 رد کند و چیزی نسازد", async () => {
      const res = await request(app)
        .post("/api/categories/bulk")
        .set("Authorization", `Bearer ${adminToken}`)
        .send([
          { title: "لپ‌تاپ", parent: rootCat._id },
          { title: "لپ‌تاپ", parent: rootCat._id }, // تکراری در همین درخواست
        ]);

      assert.equal(res.statusCode, 400);
      assert.ok(res.body.message.includes("ردیف 2"));

      const exists = await CategoryModel.exists({ title: "لپ‌تاپ" });
      assert.equal(exists, null);
    });

    it("باید چندین دسته‌بندی را یکجا با موفقیت بسازد (201)", async () => {
      const res = await request(app)
        .post("/api/categories/bulk")
        .set("Authorization", `Bearer ${adminToken}`)
        .send([
          { title: "لپ‌تاپ", parent: rootCat._id, order: 2 },
          { title: "مد و پوشاک", order: 2 },
        ]);

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.data.length, 2);
    });
  });

  // =========================================================================
  // بخش سوم: دریافت دسته‌بندی‌ها (عمومی و ادمین)
  // =========================================================================
  describe("GET /api/categories (Public & Admin)", () => {
    it("باید در لیست عمومی فقط دسته‌های فعال را برگرداند و فیلتر parent=root کار کند", async () => {
      // غیرفعال کردن موقت یک دسته
      await CategoryModel.updateOne(
        { title: "مد و پوشاک" },
        { $set: { isActive: false } },
      );

      const rootList = await request(app).get("/api/categories?parent=root");
      assert.equal(rootList.statusCode, 200);
      assert.equal(rootList.body.data.length, 1);
      assert.equal(rootList.body.data[0].title, "کالای دیجیتال");

      // در پنل ادمین با فیلتر isActive=false باید دیده شود
      const adminList = await request(app)
        .get("/api/categories/admin/all?isActive=false")
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(adminList.statusCode, 200);
      assert.equal(adminList.body.data.length, 1);
      assert.equal(adminList.body.data[0].title, "مد و پوشاک");

      await CategoryModel.updateOne(
        { title: "مد و پوشاک" },
        { $set: { isActive: true } },
      );
    });

    it("باید جزئیات دسته را با ID، با Slug و لیست زیردسته‌ها (/children) برگرداند", async () => {
      const byId = await request(app).get(`/api/categories/${childCat._id}`);
      assert.equal(byId.statusCode, 200);
      assert.equal(byId.body.data.parent.title, "کالای دیجیتال");

      const bySlug = await request(app).get(
        `/api/categories/slug/${encodeURIComponent(rootCat.slug)}`,
      );
      assert.equal(bySlug.statusCode, 200);
      assert.equal(bySlug.body.data._id, rootCat._id);

      const children = await request(app).get(
        `/api/categories/${rootCat._id}/children`,
      );
      assert.equal(children.statusCode, 200);
      assert.equal(children.body.data.length, 2); // گوشی موبایل و لپ‌تاپ
    });
  });

  // =========================================================================
  // بخش چهارم: ویرایش دسته‌بندی و قوانین تغییر والد (PUT /api/categories/:id)
  // =========================================================================
  describe("PUT /api/categories/:id", () => {
    it("باید از قرار دادن دسته‌بندی به عنوان زیرمجموعه خودش یا فرزندانش جلوگیری کند (400)", async () => {
      // ۱. والدِ خودش
      const selfParent = await request(app)
        .put(`/api/categories/${rootCat._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ parent: rootCat._id });
      assert.equal(selfParent.statusCode, 400);

      // ۲. والدِ فرزندش (ایجاد حلقه)
      const cycleParent = await request(app)
        .put(`/api/categories/${rootCat._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ parent: childCat._id });
      assert.equal(cycleParent.statusCode, 400);
    });

    it("باید وقتی دسته‌بندی دارای محصول است اجازه تغییر parent را ندهد (409)", async () => {
      const tempProduct = await ProductModel.create({
        title: "آیفون ۱۵",
        slug: "iphone-15-test",
        description: "توضیحات تست محصول",
        price: 50000000,
        categoryId: childCat._id,
      });

      const res = await request(app)
        .put(`/api/categories/${childCat._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ parent: null });

      assert.equal(res.statusCode, 409);
      assert.ok(res.body.message.includes("محصول دارد"));

      await ProductModel.findByIdAndDelete(tempProduct._id);
    });

    it("باید وقتی کلید ویژگی (Option) با والد جدید تداخل دارد خطای 409 بدهد", async () => {
      const fashionCat = await CategoryModel.findOne({ title: "مد و پوشاک" });

      // تعریف ویژگی با کلید brand روی هر دو دسته
      await OptionModel.create([
        {
          title: "برند",
          key: "brand",
          type: "string",
          category: fashionCat._id,
        },
        {
          title: "برند موبایل",
          key: "brand",
          type: "string",
          category: childCat._id,
        },
      ]);

      const res = await request(app)
        .put(`/api/categories/${childCat._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ parent: fashionCat._id });

      assert.equal(res.statusCode, 409);
      assert.ok(res.body.message.includes("تداخل"));

      await OptionModel.deleteMany({});
    });

    it("باید عنوان دسته‌بندی و اسلاگ آن را با موفقیت آپدیت کند (200)", async () => {
      const res = await request(app)
        .put(`/api/categories/${childCat._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "تلفن همراه هوشمند" });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.title, "تلفن همراه هوشمند");
      assert.notEqual(res.body.data.slug, childCat.slug);
      const oldSlug = childCat.slug;
      childCat = res.body.data;
      assert.ok(childCat.previousSlugs.includes(oldSlug));

      // لینک قدیمی (اسلاگ قبلی) ۴۰۴ نمی‌دهد و دسته را با اسلاگ جدید برمی‌گرداند
      const old = await request(app).get(
        `/api/categories/slug/${encodeURIComponent(oldSlug)}`,
      );
      assert.equal(old.statusCode, 200);
      assert.equal(old.body.data.slug, childCat.slug);
    });
  });

  // =========================================================================
  // بخش پنجم: حذف تکی و حذف گروهی دو مرحله‌ای (DELETE)
  // =========================================================================
  describe("DELETE /api/categories/:id & DELETE /api/categories/bulk", () => {
    it("باید از حذف دسته‌بندی دارای زیردسته جلوگیری کند (400)", async () => {
      const res = await request(app)
        .delete(`/api/categories/${rootCat._id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 400);
      assert.ok(res.body.message.includes("زیردسته‌های"));
    });

    it("باید از حذف دسته‌بندی دارای محصول جلوگیری کند (409)", async () => {
      const prod = await ProductModel.create({
        title: "سامسونگ S24",
        slug: "samsung-s24-test",
        description: "توضیحات تست محصول",
        price: 45000000,
        categoryId: childCat._id,
      });

      const res = await request(app)
        .delete(`/api/categories/${childCat._id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 409);

      await ProductModel.findByIdAndDelete(prod._id);
    });

    it("باید با حذف تکی دسته‌بندی، ویژگی‌های (Options) آن را هم پاک کند (204)", async () => {
      const laptopCat = await CategoryModel.findOne({ title: "لپ‌تاپ" });
      await OptionModel.create({
        title: "پردازنده",
        key: "cpu",
        type: "string",
        category: laptopCat._id,
      });

      const res = await request(app)
        .delete(`/api/categories/${laptopCat._id}`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 204);

      const optCount = await OptionModel.countDocuments({
        category: laptopCat._id,
      });
      assert.equal(optCount, 0);
    });

    it("باید حذف گروهی دو مرحله‌ای (428 -> 200) را اجرا کند و دسته‌های دارای محصول را رد (skip) کند", async () => {
      const fashionCat = await CategoryModel.findOne({ title: "مد و پوشاک" });

      // روی fashionCat یک محصول می‌گذاریم تا در حذف گروهی skip شود
      await ProductModel.create({
        title: "پیراهن مردانه",
        slug: "shirt-test",
        description: "توضیحات پیراهن مردانه",
        price: 800000,
        categoryId: fashionCat._id,
      });

      // مرحله ۱: درخواست بدون confirmationToken -> دریافت 428 و توکن تایید
      const step1 = await request(app)
        .delete("/api/categories/bulk?all=true")
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(step1.statusCode, 428);
      assert.equal(step1.body.meta.requiresConfirmation, true);
      const token = step1.body.meta.confirmationToken;
      assert.ok(token);

      // مرحله ۲: ارسال مجدد همراه با confirmationToken
      // باید childCat و سپس rootCat را از پایین به بالا حذف کند، اما fashionCat را به خاطر داشتن محصول skip کند
      const step2 = await request(app)
        .delete(
          `/api/categories/bulk?all=true&confirmationToken=${encodeURIComponent(token)}`,
        )
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(step2.statusCode, 200);
      assert.equal(step2.body.data.deleted, 2); // childCat + rootCat
      assert.equal(step2.body.data.skipped.length, 1); // fashionCat
      assert.equal(step2.body.data.skipped[0].id, String(fashionCat._id));
    });
  });
});
