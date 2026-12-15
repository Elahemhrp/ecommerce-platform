const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");
const UserModel = require("../src/modules/user/user.model");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۲. تست جامع ماژول کاربران (User Module)", () => {
  let normalUser;
  let userToken;
  let otpOnlyUser;
  let otpUserToken;
  let adminUser;
  let adminToken;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await UserModel.deleteMany({});

    // ۱. ساخت یک کاربر عادی دارای رمز عبور
    normalUser = await UserModel.create({
      phoneNumber: "09121000001",
      password: "password123",
      firstName: "الهه",
      lastName: "محرم‌پور",
      email: "elahe@example.com",
      role: "user",
    });
    userToken = signToken(normalUser._id);

    // ۲. ساخت کاربری که با OTP آمده و هنوز رمز ندارد
    otpOnlyUser = await UserModel.create({
      phoneNumber: "09121000002",
      firstName: "مریم",
      lastName: "رضایی",
      email: "maryam@example.com",
      role: "user",
    });
    otpUserToken = signToken(otpOnlyUser._id);

    // ۳. ساخت کاربر ادمین
    adminUser = await UserModel.create({
      phoneNumber: "09121000003",
      password: "adminPassword123",
      firstName: "مدیر",
      lastName: "سیستم",
      role: "admin",
    });
    adminToken = signToken(adminUser._id);
  });

  after(async () => {
    await UserModel.deleteMany({});
    await closeAllConnections();
  });

  // =========================================================================
  // بخش اول: دریافت و ویرایش پروفایل (GET & PATCH /api/users/profile)
  // =========================================================================
  describe("GET & PATCH /api/users/profile", () => {
    it("باید بدون توکن به GET /api/users/profile خطای 401 بدهد", async () => {
      const res = await request(app).get("/api/users/profile");
      assert.equal(res.statusCode, 401);
    });

    it("باید پروفایل کاربر لاگین‌شده را بدون فیلد password برگرداند (200)", async () => {
      const res = await request(app)
        .get("/api/users/profile")
        .set("Authorization", `Bearer ${userToken}`);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.phoneNumber, "09121000001");
      assert.equal(res.body.data.firstName, "الهه");
      assert.equal(res.body.data.password, undefined);
      // کاربر با رمز: فرانت باید فرم «تغییر رمز» را نشان دهد
      assert.equal(res.body.data.hasPassword, true);
    });

    it("باید به ارسال بدنه خالی در PATCH /api/users/profile خطای 400 بدهد", async () => {
      const res = await request(app)
        .patch("/api/users/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({});

      assert.equal(res.statusCode, 400);
    });

    it("باید به ارسال فیلدهای غیرمجاز مثل role یا phoneNumber خطای 400 بدهد", async () => {
      const res = await request(app)
        .patch("/api/users/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ role: "admin" });

      assert.equal(res.statusCode, 400);
      assert.ok(res.body.message.includes("قابل ویرایش نیست"));
    });

    it("باید به فرمت نامعتبر ایمیل یا آواتار غیر URI خطای 400 بدهد", async () => {
      const res = await request(app)
        .patch("/api/users/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ email: "not-an-email", avatar: "not-a-url" });

      assert.equal(res.statusCode, 400);
    });

    it("باید اطلاعات پروفایل را با موفقیت آپدیت کند (200)", async () => {
      const res = await request(app)
        .patch("/api/users/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          firstName: "الهه",
          lastName: "محرم‌پور چلک",
          address: "تهران، خیابان ولیعصر",
          avatar: "https://example.com/avatar.png",
        });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.lastName, "محرم‌پور چلک");
      assert.equal(res.body.data.address, "تهران، خیابان ولیعصر");
      assert.equal(res.body.data.avatar, "https://example.com/avatar.png");
    });

    it("باید به ثبت ایمیل تکراری متعلق به کاربر دیگر خطای 409 بدهد", async () => {
      const res = await request(app)
        .patch("/api/users/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ email: "maryam@example.com" });

      assert.equal(res.statusCode, 409);
    });

    it("باید با ارسال null یا رشته خالی، فیلدهای email، address و avatar را پاک ($unset) کند", async () => {
      const res = await request(app)
        .patch("/api/users/profile")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ email: null, address: "", avatar: null });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.email, undefined);
      assert.equal(res.body.data.address, undefined);
      assert.equal(res.body.data.avatar, undefined);
    });
  });

  // =========================================================================
  // بخش دوم: ثبت موقعیت مکانی و آدرس (PATCH /api/users/location)
  // =========================================================================
  describe("PATCH /api/users/location", () => {
    it("باید به مختصات خارج از بازه یا کد پستی غیر ۱۰ رقمی خطای 400 بدهد", async () => {
      const res = await request(app)
        .patch("/api/users/location")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          longitude: 200, // نامعتبر (بیشتر از 180)
          latitude: 35.6892,
          postalCode: "12345", // نامعتبر (کمتر از ۱۰ رقم)
        });

      assert.equal(res.statusCode, 400);
    });

    it("باید آدرس و مختصات GeoJSON را با موفقیت ذخیره کند (200)", async () => {
      const res = await request(app)
        .patch("/api/users/location")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          longitude: 51.389,
          latitude: 35.6892,
          province: "تهران",
          city: "تهران",
          address: "میدان ونک، پلاک ۱۰",
          postalCode: "1234567890",
        });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.location.type, "Point");
      assert.deepEqual(res.body.data.location.coordinates, [51.389, 35.6892]);
      assert.equal(res.body.data.location.city, "تهران");
      assert.equal(res.body.data.location.postalCode, "1234567890");
    });

    it("باید در آپدیت بعدی کل آبجکت location را جایگزین کند و فیلدهای ارسال‌نشده را پاک کند", async () => {
      const res = await request(app)
        .patch("/api/users/location")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          longitude: 50.9915,
          latitude: 35.8327,
          city: "کرج",
          // postalCode و province را نمی‌فرستیم تا ببینیم پاک می‌شوند یا نه
        });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.location.city, "کرج");
      assert.equal(res.body.data.location.postalCode, undefined);
      assert.equal(res.body.data.location.province, undefined);
    });
  });

  // =========================================================================
  // بخش سوم: تغییر رمز عبور (PATCH /api/users/change-password)
  // =========================================================================
  describe("PATCH /api/users/change-password", () => {
    it("باید به کاربری که با OTP آمده اجازه دهد بدون currentPassword برای اولین بار رمز بگذارد (200)", async () => {
      const res = await request(app)
        .patch("/api/users/change-password")
        .set("Authorization", `Bearer ${otpUserToken}`)
        .send({ newPassword: "firstPassword123" });

      assert.equal(res.statusCode, 200);
      assert.ok(res.body.data.token);
      otpUserToken = res.body.data.token;
    });

    it("باید وقتی کاربر دارای رمز، currentPassword را نمی‌فرستد خطای 400 بدهد", async () => {
      const res = await request(app)
        .patch("/api/users/change-password")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ newPassword: "newPassword123" });

      assert.equal(res.statusCode, 400);
    });

    it("باید وقتی رمز جدید با رمز فعلی یکسان است خطای 400 بدهد", async () => {
      const res = await request(app)
        .patch("/api/users/change-password")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          currentPassword: "password123",
          newPassword: "password123",
        });

      assert.equal(res.statusCode, 400);
    });

    it("باید وقتی currentPassword اشتباه است خطای 401 بدهد", async () => {
      const res = await request(app)
        .patch("/api/users/change-password")
        .set("Authorization", `Bearer ${userToken}`)
        .send({
          currentPassword: "wrongPassword",
          newPassword: "newPassword123",
        });

      assert.equal(res.statusCode, 401);
    });

    it("باید رمز را تغییر دهد، توکن جدید بدهد و توکن قبلی را باطل کند", async () => {
      await new Promise((r) => setTimeout(r, 1100));
      const oldToken = userToken;

      const res = await request(app)
        .patch("/api/users/change-password")
        .set("Authorization", `Bearer ${oldToken}`)
        .send({
          currentPassword: "password123",
          newPassword: "newPassword123",
        });

      assert.equal(res.statusCode, 200);
      assert.ok(res.body.data.token);
      userToken = res.body.data.token;

      // تست باطل شدن توکن قبلی
      const checkOld = await request(app)
        .get("/api/users/profile")
        .set("Authorization", `Bearer ${oldToken}`);
      assert.equal(checkOld.statusCode, 401);

      // تست کار کردن توکن جدید
      const checkNew = await request(app)
        .get("/api/users/profile")
        .set("Authorization", `Bearer ${userToken}`);
      assert.equal(checkNew.statusCode, 200);
    });
  });

  // =========================================================================
  // بخش چهارم: مدیریت کاربران توسط ادمین (GET /admin/all & PATCH /admin/:id/toggle-status)
  // =========================================================================
  describe("روت‌های ادمین (Admin User Management)", () => {
    it("باید به کاربر عادی برای دیدن لیست کاربران خطای 403 Forbidden بدهد", async () => {
      const res = await request(app)
        .get("/api/users/admin/all")
        .set("Authorization", `Bearer ${userToken}`);

      assert.equal(res.statusCode, 403);
    });

    it("باید به بازه تاریخ نامعتبر (createdFrom بعد از createdTo) خطای 400 بدهد", async () => {
      const res = await request(app)
        .get("/api/users/admin/all?createdFrom=2026-10-10&createdTo=2026-10-01")
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 400);
    });

    it("باید با جستجوی چندکلمه‌ای («الهه محرم») کاربر مورد نظر را پیدا کند (200)", async () => {
      const res = await request(app)
        .get(
          `/api/users/admin/all?search=${encodeURIComponent("الهه محرم")}&role=user`,
        )
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.length, 1);
      assert.equal(res.body.data[0].firstName, "الهه");
      assert.ok(res.body.pagination);
    });

    it("باید وقتی ادمین می‌خواهد حساب خودش را مسدود کند خطای 400 بدهد", async () => {
      const res = await request(app)
        .patch(`/api/users/admin/${adminUser._id}/toggle-status`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(res.statusCode, 400);
      assert.ok(res.body.message.includes("خودتان"));
    });

    it("باید کاربر را مسدود کند (isActive: false) و دسترسی توکن او را قطع کند (403)", async () => {
      // ۱. مسدودسازی توسط ادمین
      const blockRes = await request(app)
        .patch(`/api/users/admin/${normalUser._id}/toggle-status`)
        .set("Authorization", `Bearer ${adminToken}`);

      assert.equal(blockRes.statusCode, 200);
      assert.equal(blockRes.body.data.isActive, false);

      // ۲. تلاش کاربر مسدودشده برای دیدن پروفایلش باید 403 بخورد
      const profileRes = await request(app)
        .get("/api/users/profile")
        .set("Authorization", `Bearer ${userToken}`);
      assert.equal(profileRes.statusCode, 403);

      // ۳. رفع مسدودیت مجدد توسط ادمین
      const unblockRes = await request(app)
        .patch(`/api/users/admin/${normalUser._id}/toggle-status`)
        .set("Authorization", `Bearer ${adminToken}`);
      assert.equal(unblockRes.statusCode, 200);
      assert.equal(unblockRes.body.data.isActive, true);
    });
  });
});
