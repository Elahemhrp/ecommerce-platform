const { ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const Joi = require("joi");
const { Op } = require("sequelize");
const env = require("../src/config/env");
const {
  objectId,
  csvList,
  booleanQuery,
  dateQuery,
  pagination,
  bulkDeleteQuerySchema,
} = require("../src/shared/validators/common.validator");
const {
  isSet,
  escapeRegex,
  resolveSort,
  mongoRange,
  mongoDateRange,
  sequelizeRange,
} = require("../src/shared/utils/query.util");
const {
  fingerprintIds,
  targetKeyFor,
  issueConfirmation,
  assertConfirmation,
} = require("../src/shared/utils/confirmation.util");
const {
  normalizePhone,
  toEnglishDigits,
} = require("../src/shared/utils/phone.util");
const {
  getPaginationParams,
  formatPaginationData,
} = require("../src/shared/utils/pagination");

const ID1 = "65f1a2b3c4d5e6f7a8b9c0d1";
const ID2 = "65f1a2b3c4d5e6f7a8b9c0d2";
const ID3 = "65f1a2b3c4d5e6f7a8b9c0d3";

const errorOf = (schema, value) =>
  schema.validate(value, { abortEarly: false }).error;

describe("۰. تست واحد ابزارهای مشترک (Common)", () => {
  before(async () => {
    await ensureTestMySQLDatabase();
  });

  describe("common.validator", () => {
    it("objectId شناسه ۲۴ کاراکتری هگز را می‌پذیرد و بقیه را رد می‌کند", () => {
      const schema = Joi.object({ id: objectId("شناسه") });
      assert.equal(errorOf(schema, { id: ID1 }), undefined);
      assert.ok(errorOf(schema, { id: "abc" }));
      assert.ok(errorOf(schema, { id: "65f1a2b3c4d5e6f7a8b9c0dz" }));
    });

    it("csvList لیست جداشده با کاما را می‌گیرد، تکراری‌ها را حذف و سقف را چک می‌کند", () => {
      const schema = Joi.object({
        ids: csvList(objectId("شناسه"), { max: 2, label: "لیست" }),
      });

      const ok = schema.validate({ ids: `${ID1},${ID2}` });
      assert.equal(ok.error, undefined);
      assert.deepEqual(ok.value.ids, [ID1, ID2]);

      const dup = schema.validate({ ids: [ID1, ID1] });
      assert.deepEqual(dup.value.ids, [ID1]);

      const tooMany = errorOf(schema, { ids: `${ID1},${ID2},${ID3}` });
      assert.ok(tooMany.message.includes("حداکثر 2"));

      assert.ok(errorOf(schema, { ids: `${ID1},abc` }));
    });

    it("booleanQuery مقادیر 1/0/yes را می‌پذیرد و مقدار خالی را نادیده می‌گیرد", () => {
      const schema = Joi.object({ flag: booleanQuery() });
      assert.equal(schema.validate({ flag: "1" }).value.flag, true);
      assert.equal(schema.validate({ flag: "0" }).value.flag, false);
      assert.equal(schema.validate({ flag: "yes" }).value.flag, true);
      assert.equal(schema.validate({ flag: "" }).value.flag, undefined);
      assert.ok(errorOf(schema, { flag: "maybe" }));
    });

    it("dateQuery تاریخ ISO را می‌پذیرد و متن نامعتبر را رد می‌کند", () => {
      const schema = Joi.object({ d: dateQuery() });
      const res = schema.validate({ d: "2026-10-10" });
      assert.equal(res.error, undefined);
      assert.ok(res.value.d instanceof Date);
      assert.ok(errorOf(schema, { d: "not-a-date" }));
    });

    it("pagination مقدار پیش‌فرض، سقف limit و حداقل page را اعمال می‌کند", () => {
      const schema = Joi.object(
        pagination({ defaultLimit: 20, maxLimit: 100 }),
      );
      const defaults = schema.validate({});
      assert.equal(defaults.value.page, 1);
      assert.equal(defaults.value.limit, 20);
      assert.ok(errorOf(schema, { limit: "101" }));
      assert.ok(errorOf(schema, { page: "0" }));
    });

    it("bulkDeleteQuerySchema دقیقاً یکی از ids یا all=true را می‌خواهد", () => {
      assert.equal(
        errorOf(bulkDeleteQuerySchema, { ids: `${ID1},${ID2}` }),
        undefined,
      );
      assert.equal(errorOf(bulkDeleteQuerySchema, { all: "true" }), undefined);
      assert.ok(errorOf(bulkDeleteQuerySchema, { ids: ID1, all: "true" }));
      assert.ok(errorOf(bulkDeleteQuerySchema, {}));
    });
  });

  describe("query.util", () => {
    it("isSet فقط undefined، null و رشته خالی را خالی حساب می‌کند", () => {
      assert.equal(isSet(undefined), false);
      assert.equal(isSet(null), false);
      assert.equal(isSet(""), false);
      assert.equal(isSet(0), true);
    });

    it("escapeRegex کاراکترهای خاص regex را escape می‌کند", () => {
      assert.equal(escapeRegex("a.b*c"), "a\\.b\\*c");
    });

    it("resolveSort فقط کلیدهای مجاز را می‌پذیرد و برای بقیه fallback برمی‌گرداند", () => {
      const map = { price_asc: { price: 1 } };
      assert.deepEqual(resolveSort("price_asc", map, { x: 1 }), { price: 1 });
      assert.deepEqual(resolveSort("toString", map, { x: 1 }), { x: 1 });
      assert.deepEqual(resolveSort(undefined, map, { x: 1 }), { x: 1 });
    });

    it("mongoRange بازه را با $gte و $lte می‌سازد", () => {
      assert.equal(mongoRange(undefined, undefined), undefined);
      assert.deepEqual(mongoRange(0, undefined), { $gte: 0 });
      assert.deepEqual(mongoRange(1, 5), { $gte: 1, $lte: 5 });
    });

    it("mongoDateRange تاریخ پایان بدون ساعت را تا آخر همان روز (UTC) می‌گیرد", () => {
      const range = mongoDateRange("2026-10-10", "2026-10-10");
      assert.equal(range.$gte.toISOString(), "2026-10-10T00:00:00.000Z");
      assert.equal(range.$lte.toISOString(), "2026-10-10T23:59:59.999Z");
    });

    it("mongoDateRange اگر تاریخ پایان ساعت داشته باشد همان را نگه می‌دارد", () => {
      const range = mongoDateRange(undefined, "2026-10-10T12:00:00.000Z");
      assert.equal(range.$lte.toISOString(), "2026-10-10T12:00:00.000Z");
      assert.equal(range.$gte, undefined);
    });

    it("sequelizeRange کلیدهای Op را می‌سازد", () => {
      const range = sequelizeRange(5, undefined);
      assert.equal(range[Op.gte], 5);
      assert.equal(range[Op.lte], undefined);
      assert.equal(sequelizeRange(undefined, undefined), undefined);
    });
  });

  describe("confirmation.util", () => {
    const base = {
      adminId: "admin-1",
      scope: "product",
      targetKey: "all",
      count: 3,
    };

    it("fingerprintIds بدون توجه به ترتیب و تکرار یکسان است", () => {
      assert.equal(fingerprintIds([ID1, ID2]), fingerprintIds([ID2, ID1, ID1]));
    });

    it("targetKeyFor برای all مقدار ثابت و برای ids اثرانگشت می‌دهد", () => {
      assert.equal(targetKeyFor({ all: true, ids: [] }), "all");
      assert.match(targetKeyFor({ all: false, ids: [ID1] }), /^ids:/);
    });

    it("توکن صادرشده با همان مشخصات قابل قبول است و مدت 120 ثانیه دارد", () => {
      const { token, expiresInSeconds } = issueConfirmation(base);
      assert.equal(expiresInSeconds, 120);
      assert.doesNotThrow(() => assertConfirmation(token, base));
    });

    it("مشخصات متفاوت (ادمین، ماژول یا هدف) با 403 رد می‌شوند", () => {
      const { token } = issueConfirmation(base);
      const statusWith = (overrides) => {
        try {
          assertConfirmation(token, { ...base, ...overrides });
          return 200;
        } catch (e) {
          return e.status;
        }
      };
      assert.equal(statusWith({ adminId: "admin-2" }), 403);
      assert.equal(statusWith({ scope: "category" }), 403);
      assert.equal(statusWith({ targetKey: "ids:x" }), 403);
    });

    it("تغییر تعداد موارد هدف با 409 رد می‌شود", () => {
      const { token } = issueConfirmation(base);
      assert.throws(
        () => assertConfirmation(token, { ...base, count: 4 }),
        (e) => e.status === 409,
      );
    });

    it("توکن خراب و توکن منقضی با 400 رد می‌شوند", () => {
      assert.throws(
        () => assertConfirmation("bad.token.value", base),
        (e) => e.status === 400,
      );

      const expired = jwt.sign(
        {
          purpose: "bulk-delete",
          adm: base.adminId,
          scope: base.scope,
          tgt: base.targetKey,
          cnt: base.count,
          exp: Math.floor(Date.now() / 1000) - 10,
        },
        `${env.JWT_SECRET}:bulk-delete`,
      );
      assert.throws(
        () => assertConfirmation(expired, base),
        (e) => e.status === 400,
      );
    });
  });

  describe("phone.util", () => {
    it("شماره استاندارد بدون تغییر برمی‌گردد", () => {
      assert.equal(normalizePhone("09123456789"), "09123456789");
    });

    it("ارقام فارسی و عربی به انگلیسی تبدیل می‌شوند", () => {
      assert.equal(normalizePhone("۰۹۱۲۳۴۵۶۷۸۹"), "09123456789");
      assert.equal(normalizePhone("٠٩١٢٣٤٥٦٧٨٩"), "09123456789");
      assert.equal(toEnglishDigits("۱۲۳"), "123");
    });

    it("+98، 0098، 98 و 9 بدون صفر به شکل 09 برمی‌گردند", () => {
      assert.equal(normalizePhone("+989123456789"), "09123456789");
      assert.equal(normalizePhone("00989123456789"), "09123456789");
      assert.equal(normalizePhone("989123456789"), "09123456789");
      assert.equal(normalizePhone("9123456789"), "09123456789");
    });

    it("فاصله، خط تیره و پرانتز حذف می‌شوند", () => {
      assert.equal(normalizePhone(" 0912 345-6789 "), "09123456789");
      assert.equal(normalizePhone("(0912) 345 6789"), "09123456789");
    });

    it("شماره نامعتبر، خالی و undefined نتیجه null دارند", () => {
      assert.equal(normalizePhone("0912345"), null);
      assert.equal(normalizePhone(""), null);
      assert.equal(normalizePhone(undefined), null);
      assert.equal(normalizePhone(null), null);
    });
  });

  describe("pagination.util", () => {
    it("getPaginationParams مقدار صفحه و اندازه را به skip تبدیل می‌کند", () => {
      assert.deepEqual(getPaginationParams("3", "5"), {
        size: 5,
        skip: 10,
        currentPage: 3,
      });
    });

    it("getPaginationParams بدون ورودی مقدار پیش‌فرض می‌دهد", () => {
      assert.deepEqual(getPaginationParams(undefined, undefined), {
        size: 10,
        skip: 0,
        currentPage: 1,
      });
    });

    it("formatPaginationData وضعیت صفحه قبل و بعد را درست محاسبه می‌کند", () => {
      assert.deepEqual(formatPaginationData(23, 2, 10), {
        totalItems: 23,
        totalPages: 3,
        currentPage: 2,
        limit: 10,
        hasNextPage: true,
        hasPrevPage: true,
      });
      const empty = formatPaginationData(0, 1, 10);
      assert.equal(empty.totalPages, 0);
      assert.equal(empty.hasNextPage, false);
    });
  });
});
