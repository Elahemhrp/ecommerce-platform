const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");
const UserModel = require("../src/modules/user/user.model");
const { redisClient, bullConnection } = require("../src/config/redis");

describe("۱. تست جامع ماژول احراز هویت (Auth & OTP)", () => {
  before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await UserModel.deleteMany({});
    const otpKeys = await redisClient.keys("otp:*");
    if (otpKeys.length > 0) await redisClient.del(otpKeys);
  });

  after(async () => {
    await UserModel.deleteMany({});
    const otpKeys = await redisClient.keys("otp:*");
    if (otpKeys.length > 0) await redisClient.del(otpKeys);
    await closeAllConnections();
  });

  // =========================================================================
  // بخش اول: ارسال کد یک‌بارمصرف (POST /api/auth/send-otp)
  // =========================================================================
  describe("POST /api/auth/send-otp", () => {
    it("باید به شماره موبایل نامعتبر خطای 400 بدهد (تست Validator)", async () => {
      const res = await request(app)
        .post("/api/auth/send-otp")
        .send({ phoneNumber: "0912345" });

      assert.equal(res.statusCode, 400);
      assert.equal(res.body.success, false);
    });

    it("باید وقتی شماره موبایل ارسال نمی‌شود خطای 400 بدهد", async () => {
      const res = await request(app).post("/api/auth/send-otp").send({});
      assert.equal(res.statusCode, 400);
    });

    it("باید شماره با ارقام فارسی و +98 را نرمال‌سازی کند و کد OTP بفرستد (200)", async () => {
      const res = await request(app)
        .post("/api/auth/send-otp")
        .send({ phoneNumber: "+98۹۱۲۱۱۱۱۱۱۱" });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.success, true);
      assert.match(res.body.data.otp, /^\d{5}$/);
      assert.equal(res.body.data.expiresInSeconds, 120);
    });

    it("باید به درخواست مجدد کد زودتر از ۶۰ ثانیه خطای 429 بدهد (Cooldown)", async () => {
      const res = await request(app)
        .post("/api/auth/send-otp")
        .send({ phoneNumber: "09121111111" });

      assert.equal(res.statusCode, 429);
      assert.equal(res.body.success, false);
    });
  });

  // =========================================================================
  // بخش دوم: ثبت‌نام با رمز عبور (POST /api/auth/register)
  // =========================================================================
  describe("POST /api/auth/register", () => {
    let validOtp;

    before(async () => {
      await redisClient.del("otp:auth:09121111111");
      const res = await request(app)
        .post("/api/auth/send-otp")
        .send({ phoneNumber: "09121111111" });
      validOtp = res.body.data.otp;
    });

    it("باید به رمز عبور کمتر از ۶ کاراکتر یا ایمیل نامعتبر خطای 400 بدهد", async () => {
      const res = await request(app).post("/api/auth/register").send({
        phoneNumber: "09121111111",
        otp: validOtp,
        password: "123",
        email: "invalid-email",
      });

      assert.equal(res.statusCode, 400);
      assert.equal(res.body.success, false);
    });

    it("باید به کد OTP غیر ۵ رقمی خطای 400 بدهد", async () => {
      const res = await request(app).post("/api/auth/register").send({
        phoneNumber: "09121111111",
        otp: "123",
        password: "password123",
      });

      assert.equal(res.statusCode, 400);
    });

    it("باید به کد OTP اشتباه خطای 400 بدهد", async () => {
      const wrongOtp = validOtp === "11111" ? "22222" : "11111";
      const res = await request(app).post("/api/auth/register").send({
        phoneNumber: "09121111111",
        otp: wrongOtp,
        password: "password123",
      });

      assert.equal(res.statusCode, 400);
      assert.ok(res.body.message.includes("اشتباه"));
    });

    it("باید با اطلاعات صحیح و ارقام فارسی در OTP با موفقیت ثبت‌نام کند (201) و کوکی ست کند", async () => {
      const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
      const otpWithPersian =
        persianDigits[Number(validOtp[0])] + validOtp.slice(1);

      const res = await request(app).post("/api/auth/register").send({
        phoneNumber: "09121111111",
        otp: otpWithPersian,
        password: "password123",
        email: "TestUser@Example.com",
        firstName: "سارا",
        lastName: "احمدی",
      });

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.success, true);
      assert.ok(res.body.data.token);
      assert.equal(res.body.data.user.phoneNumber, "09121111111");
      assert.equal(res.body.data.user.email, "testuser@example.com");
      assert.equal(res.body.data.user.password, undefined);
      assert.ok(res.headers["set-cookie"]);
    });

    it("باید از مصرف دوباره همان کد OTP جلوگیری کند (One-Time Use)", async () => {
      const res = await request(app).post("/api/auth/register").send({
        phoneNumber: "09121111111",
        otp: validOtp,
        password: "password123",
      });

      assert.equal(res.statusCode, 400);
    });

    it("باید به ثبت‌نام با ایمیل تکراری خطای 409 بدهد", async () => {
      const otpRes = await request(app)
        .post("/api/auth/send-otp")
        .send({ phoneNumber: "09122222222" });

      const res = await request(app).post("/api/auth/register").send({
        phoneNumber: "09122222222",
        otp: otpRes.body.data.otp,
        password: "password123",
        email: "testuser@example.com",
      });

      assert.equal(res.statusCode, 409);
    });

    it("باید به ثبت‌نام با شماره موبایل تکراری خطای 409 بدهد", async () => {
      await redisClient.del("otp:auth:09121111111");
      const otpRes = await request(app)
        .post("/api/auth/send-otp")
        .send({ phoneNumber: "09121111111" });

      const res = await request(app).post("/api/auth/register").send({
        phoneNumber: "09121111111",
        otp: otpRes.body.data.otp,
        password: "password123",
      });

      assert.equal(res.statusCode, 409);
    });
  });

  // =========================================================================
  // بخش سوم: ورود با کد یک‌بارمصرف و قفل شدن تلاش‌های اشتباه (POST /api/auth/verify-otp)
  // =========================================================================
  describe("POST /api/auth/verify-otp", () => {
    it("باید بعد از ۵ بار وارد کردن کد اشتباه، کد را باطل کند و خطای 429 بدهد", async () => {
      const phone = "09123333333";
      await request(app)
        .post("/api/auth/send-otp")
        .send({ phoneNumber: phone });

      for (let i = 0; i < 4; i++) {
        const attempt = await request(app)
          .post("/api/auth/verify-otp")
          .send({ phoneNumber: phone, otp: "00000" });
        assert.equal(attempt.statusCode, 400);
      }

      const fifthAttempt = await request(app)
        .post("/api/auth/verify-otp")
        .send({ phoneNumber: phone, otp: "00000" });
      assert.equal(fifthAttempt.statusCode, 429);
    });

    it("باید برای شماره جدید به صورت خودکار حساب بسازد (201 و isNewUser: true)", async () => {
      const phone = "09124444444";
      const otpRes = await request(app)
        .post("/api/auth/send-otp")
        .send({ phoneNumber: phone });

      const res = await request(app)
        .post("/api/auth/verify-otp")
        .send({ phoneNumber: phone, otp: otpRes.body.data.otp });

      assert.equal(res.statusCode, 201);
      assert.equal(res.body.data.isNewUser, true);
      assert.equal(res.body.data.user.phoneNumber, phone);
      // حساب ساخته‌شده با کد یکبارمصرف رمز ندارد؛ فرانت باید «تعیین رمز» نشان دهد
      assert.equal(res.body.data.user.hasPassword, false);
      assert.equal(res.body.data.user.password, undefined);
    });

    it("باید برای شماره از قبل موجود، وارد حساب شود (200 و isNewUser: false)", async () => {
      const phone = "09124444444";
      await redisClient.del(`otp:auth:${phone}`);
      const otpRes = await request(app)
        .post("/api/auth/send-otp")
        .send({ phoneNumber: phone });

      const res = await request(app)
        .post("/api/auth/verify-otp")
        .send({ phoneNumber: phone, otp: otpRes.body.data.otp });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.isNewUser, false);
    });
  });

  // =========================================================================
  // بخش چهارم: ورود با رمز عبور (POST /api/auth/login)
  // =========================================================================
  describe("POST /api/auth/login", () => {
    it("باید با شماره موبایل و رمز عبور صحیح وارد شود (200)", async () => {
      const res = await request(app).post("/api/auth/login").send({
        identifier: "09121111111",
        password: "password123",
      });

      assert.equal(res.statusCode, 200);
      assert.ok(res.body.data.token);
    });

    it("باید با ایمیل و رمز عبور صحیح هم وارد شود (200)", async () => {
      const res = await request(app).post("/api/auth/login").send({
        identifier: "TESTUSER@example.com",
        password: "password123",
      });

      assert.equal(res.statusCode, 200);
    });

    it("باید به رمز عبور اشتباه خطای 401 بدهد", async () => {
      const res = await request(app).post("/api/auth/login").send({
        identifier: "09121111111",
        password: "wrongpassword",
      });

      assert.equal(res.statusCode, 401);
    });

    it("باید به کاربری که با OTP ساخته شده و هنوز رمز ندارد خطای 401 یکسان بدهد", async () => {
      const res = await request(app).post("/api/auth/login").send({
        identifier: "09124444444",
        password: "anypassword",
      });

      assert.equal(res.statusCode, 401);
    });

    it("باید از ورود کاربر مسدودشده (isActive: false) با خطای 403 جلوگیری کند", async () => {
      await UserModel.updateOne(
        { phoneNumber: "09121111111" },
        { $set: { isActive: false } },
      );

      const res = await request(app).post("/api/auth/login").send({
        identifier: "09121111111",
        password: "password123",
      });

      assert.equal(res.statusCode, 403);

      await UserModel.updateOne(
        { phoneNumber: "09121111111" },
        { $set: { isActive: true } },
      );
    });
  });

  // =========================================================================
  // بخش پنجم: فراموشی و بازیابی رمز + باطل شدن توکن قبلی + خروج
  // =========================================================================
  describe("فراموشی رمز، بازیابی رمز، پروفایل (/me) و خروج (/logout)", () => {
    let oldToken;

    before(async () => {
      const loginRes = await request(app).post("/api/auth/login").send({
        identifier: "09121111111",
        password: "password123",
      });
      oldToken = loginRes.body.data.token;
    });

    it("باید با توکن معتبر اطلاعات کاربر را از GET /api/auth/me بگیرد (200)", async () => {
      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${oldToken}`);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.phoneNumber, "09121111111");
    });

    it("باید برای شماره ثبت‌نام‌نشده در forgot-password پیام 200 یکسان بدهد ولی کدی نفرستد", async () => {
      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({ phoneNumber: "09129999999" });

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.otp, undefined);
    });

    it("باید رمز عبور را با کد بازیابی تغییر دهد و توکن‌های قدیمی را باطل کند", async () => {
      await new Promise((r) => setTimeout(r, 1100));

      const forgotRes = await request(app)
        .post("/api/auth/forgot-password")
        .send({ phoneNumber: "09121111111" });

      assert.equal(forgotRes.statusCode, 200);
      const resetOtp = forgotRes.body.data.otp;

      const resetRes = await request(app)
        .post("/api/auth/reset-password")
        .send({
          phoneNumber: "09121111111",
          otp: resetOtp,
          newPassword: "newPassword456",
        });

      assert.equal(resetRes.statusCode, 200);

      const meWithOldToken = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${oldToken}`);

      assert.equal(meWithOldToken.statusCode, 401);
    });

    it("باید در POST /api/auth/logout کوکی توکن را پاک کند (200)", async () => {
      const res = await request(app).post("/api/auth/logout");
      assert.equal(res.statusCode, 200);
      assert.ok(res.headers["set-cookie"][0].includes("token=;"));
    });
  });
});
