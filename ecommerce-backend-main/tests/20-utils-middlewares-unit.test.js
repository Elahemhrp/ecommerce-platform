const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const {
  normalizePhone,
  toEnglishDigits,
} = require("../src/shared/utils/phone.util");
const SlugUtil = require("../src/shared/utils/slug.util");
const {
  mongoDateRange,
  escapeRegex,
} = require("../src/shared/utils/query.util");
const {
  getPaginationParams,
  formatPaginationData,
} = require("../src/shared/utils/pagination");
const { attachUsers } = require("../src/shared/utils/attachUsers.util");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۲۰. تست واحد ابزارها (Utils)، احراز هویت با Cookie و مدیریت خطاها", () => {
  let testUser;
  let validToken;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await UserModel.deleteMany({});

    testUser = await UserModel.create({
      phoneNumber: "09122000001",
      firstName: "الهه",
      lastName: "تست",
      email: "unit@example.com",
      role: "user",
    });
    validToken = signToken(testUser._id);
  });

  after(async () => {
    await UserModel.deleteMany({});
    await closeAllConnections();
  });

  describe("Unit Tests for Shared Utils", () => {
    it("باید انواع فرمت‌های شماره موبایل (فارسی، عربی، +98، 0098، 98، بدون صفر) را در phone.util نرمال کند", () => {
      assert.equal(toEnglishDigits("۰۱۲۳۴۵۶۷۸۹٠١٢٣"), "01234567890123");
      assert.equal(normalizePhone("۰۹۱۲-۳۴۵-۶۷۸۹"), "09123456789");
      assert.equal(normalizePhone("+98 912 345 6789"), "09123456789");
      assert.equal(normalizePhone("00989123456789"), "09123456789");
      assert.equal(normalizePhone("989123456789"), "09123456789");
      assert.equal(normalizePhone("9123456789"), "09123456789");
      assert.equal(normalizePhone("02188888888"), null);
      assert.equal(normalizePhone(null), null);
    });

    it("باید در SlugUtil کاراکترهای خاص فارسی («، ؛ ؟») را حذف و اسلاگ تمیز بسازد", () => {
      const slug = SlugUtil.generate("گوشی موبایل، تبلت و لپ‌تاپ؟!");
      assert.ok(!slug.includes("،"));
      assert.ok(!slug.includes("؟"));
      assert.equal(
        SlugUtil.generateUnique("تست", 2),
        `${SlugUtil.generate("تست")}-2`,
      );
    });

    it("باید در query.util تاریخ پایان بدون ساعت (Midnight UTC) را تا پایان همان روز (23:59:59.999) گسترش دهد", () => {
      const range = mongoDateRange("2026-10-01", "2026-10-10");
      assert.equal(range.$gte.toISOString(), "2026-10-01T00:00:00.000Z");
      assert.equal(range.$lte.toISOString(), "2026-10-10T23:59:59.999Z");

      const escaped = escapeRegex("C++ (Pro) [2026]");
      assert.equal(escaped, "C\\+\\+ \\(Pro\\) \\[2026\\]");
    });

    it("باید در pagination.js پارامترهای skip/size و hasNextPage/hasPrevPage را دقیق محاسبه کند", () => {
      const params = getPaginationParams(2, 15);
      assert.deepEqual(params, { size: 15, skip: 15, currentPage: 2 });

      const meta = formatPaginationData(45, 2, 15);
      assert.equal(meta.totalPages, 3);
      assert.equal(meta.hasNextPage, true);
      assert.equal(meta.hasPrevPage, true);
    });

    it("باید در attachUsers.util اطلاعات کاربران MongoDB را به رکوردهای MySQL متصل کند", async () => {
      const records = [
        { id: 1, userId: testUser._id.toString() },
        { id: 2, userId: new mongoose.Types.ObjectId().toString() },
      ];
      const attached = await attachUsers(records);
      assert.equal(attached[0].user.firstName, "الهه");
      assert.equal(attached[1].user, null);
    });
  });

  describe("Auth Cookie & Error Middleware Edge Cases", () => {
    it("باید احراز هویت را از طریق Cookie (بدون هدر Authorization) با موفقیت انجام دهد", async () => {
      const res = await request(app)
        .get("/api/auth/me")
        .set("Cookie", [`token=${validToken}`]);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.phoneNumber, "09122000001");
    });

    it("باید به توکن JWT دستکاری‌شده خطای 401 و به آیدی نامعتبر در مسیرهایی مثل GET /api/products/:id خطای 400 CastError بدهد", async () => {
      const badTokenRes = await request(app)
        .get("/api/auth/me")
        .set("Authorization", "Bearer invalid.jwt.token");
      assert.equal(badTokenRes.statusCode, 401);

      const castErrRes = await request(app).get(
        "/api/products/not-an-object-id",
      );
      assert.equal(castErrRes.statusCode, 400);
      assert.equal(castErrRes.body.success, false);
    });
  });
});
