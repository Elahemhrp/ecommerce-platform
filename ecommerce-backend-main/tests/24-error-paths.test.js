const { closeAllConnections } = require("./test-helper");

const { describe, it, after } = require("node:test");
const assert = require("node:assert/strict");
const {
  errorHandler,
  notFoundHandler,
} = require("../src/shared/middlewares/error.middleware");
const { checkRole } = require("../src/shared/middlewares/role.middleware");
const ApiResponse = require("../src/shared/utils/apiResponse");
const env = require("../src/config/env");
const otpService = require("../src/modules/auth/otp.service");
const { redisClient } = require("../src/config/redis");
const { sequelize, connectMySQL } = require("../src/config/db.mysql");

const mockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe("۲۴. تست کامل مسیرهای خطا، میان‌افزارها، کاوه‌نگار و اتصال دیتابیس", () => {
  after(async () => {
    await closeAllConnections();
  });

  describe("error.middleware.js (100% Branches)", () => {
    const req = { method: "POST", originalUrl: "/api/test" };

    it("باید وقتی headersSent برابر true است، مستقیم next(err) را صدا بزند", () => {
      const res = mockRes();
      res.headersSent = true;
      let calledWith = null;
      const err = new Error("Already sent");
      errorHandler(err, req, res, (e) => {
        calledWith = e;
      });
      assert.equal(calledWith, err);
    });

    it("باید خطای Mongoose ValidationError را به 400 و آرایه errors تبدیل کند", () => {
      const res = mockRes();
      const err = {
        name: "ValidationError",
        errors: {
          title: { message: "عنوان الزامی است" },
          price: { message: "قیمت نامعتبر است" },
        },
      };
      errorHandler(err, req, res, () => {});
      assert.equal(res.statusCode, 400);
      assert.deepEqual(res.body.errors, [
        "عنوان الزامی است",
        "قیمت نامعتبر است",
      ]);
    });

    it("باید خطای کد 11000 (Duplicate Key) را به 409 تبدیل کند", () => {
      const res = mockRes();
      errorHandler({ code: 11000, message: "dup" }, req, res, () => {});
      assert.equal(res.statusCode, 409);
    });

    it("باید خطای CastError را به 400 تبدیل کند", () => {
      const res = mockRes();
      errorHandler({ name: "CastError", message: "cast" }, req, res, () => {});
      assert.equal(res.statusCode, 400);
    });

    it("باید خطای SequelizeUniqueConstraintError را به 409 و SequelizeValidationError را به 400 تبدیل کند", () => {
      const res1 = mockRes();
      errorHandler(
        { name: "SequelizeUniqueConstraintError", message: "unique" },
        req,
        res1,
        () => {},
      );
      assert.equal(res1.statusCode, 409);

      const res2 = mockRes();
      errorHandler(
        {
          name: "SequelizeValidationError",
          errors: [{ message: "فیلد مالی نامعتبر" }],
        },
        req,
        res2,
        () => {},
      );
      assert.equal(res2.statusCode, 400);
      assert.deepEqual(res2.body.errors, ["فیلد مالی نامعتبر"]);
    });

    it("باید خطاهای JsonWebTokenError و TokenExpiredError را به 401 تبدیل کند", () => {
      const res1 = mockRes();
      errorHandler({ name: "JsonWebTokenError" }, req, res1, () => {});
      assert.equal(res1.statusCode, 401);

      const res2 = mockRes();
      errorHandler({ name: "TokenExpiredError" }, req, res2, () => {});
      assert.equal(res2.statusCode, 401);
    });

    it("باید خطای ناشناخته بدون status را به 500 تبدیل و لاگ کند و notFoundHandler کد 404 بدهد", () => {
      const res500 = mockRes();
      errorHandler(new Error(""), req, res500, () => {});
      assert.equal(res500.statusCode, 500);
      assert.equal(res500.body.message, "خطای داخلی سرور");

      const res404 = mockRes();
      notFoundHandler(req, res404, () => {});
      assert.equal(res404.statusCode, 404);
    });
  });

  describe("role.middleware.js & ApiResponse.error", () => {
    it("باید وقتی req.user وجود ندارد در checkRole خطای 401 بدهد", () => {
      const mw = checkRole("admin");
      let capturedError = null;
      mw({}, {}, (err) => {
        capturedError = err;
      });
      assert.equal(capturedError.status, 401);
    });

    it("باید متد ApiResponse.error پاسخ استاندارد خطا با آرایه errors بسازد", () => {
      const res = mockRes();
      ApiResponse.error(res, 422, "خطای اعتبارسنجی", ["err1"]);
      assert.equal(res.statusCode, 422);
      assert.equal(res.body.success, false);
      assert.deepEqual(res.body.errors, ["err1"]);
    });
  });

  describe("otp.service.js (Kavenegar Production Branch & Rate Limit)", () => {
    it("باید در حالت غیر development پیامک را از طریق Kavenegar ارسال کند و در صورت خطای درگاه پیامک 502 بدهد", async () => {
      const Kavenegar = require("kavenegar");
      const originalKavenegarApi = Kavenegar.KavenegarApi;
      const originalNodeEnv = env.NODE_ENV;

      try {
        env.NODE_ENV = "production";
        const phone = "09122400001";
        await redisClient.del(`otp:auth:${phone}`, `otp:auth:${phone}:sends`);

        // ۱. شبیه‌سازی موفقیت کاوه‌نگار (status 200)
        Kavenegar.KavenegarApi = () => ({
          Send(payload, cb) {
            cb([{ messageid: 1 }], 200);
          },
        });

        const okRes = await otpService.send(phone, "auth");
        assert.equal(okRes.expiresInSeconds, 120);
        assert.equal(okRes.otp, undefined); // در پروداکشن کد نباید در پاسخ برگردد

        // ۲. شبیه‌سازی شکست کاوه‌نگار (status 500) -> باید کلید ردیس را پاک کند و 502 بدهد
        await redisClient.del(`otp:auth:${phone}`);
        Kavenegar.KavenegarApi = () => ({
          Send(payload, cb) {
            cb(null, 500);
          },
        });

        await assert.rejects(
          () => otpService.send(phone, "auth"),
          (err) => err.status === 502,
        );
      } finally {
        env.NODE_ENV = originalNodeEnv;
        Kavenegar.KavenegarApi = originalKavenegarApi;
      }
    });

    it("باید وقتی سقف ارسال کد در ساعت پر شده خطای 429 بدهد و به purpose نامعتبر خطا بدهد", async () => {
      const phone = "09122400002";
      await redisClient.set(`otp:auth:${phone}:sends`, 101, "EX", 600);

      await assert.rejects(
        () => otpService.send(phone, "auth"),
        (err) => err.status === 429,
      );

      await assert.rejects(
        () => otpService.send(phone, "invalid_purpose"),
        /Unknown OTP purpose/,
      );
    });
  });

  describe("db.mysql.js (connectMySQL)", () => {
    it("باید connectMySQL در حالت عادی وصل شود و در صورت خطای اتصال process.exit(1) را صدا بزند", async () => {
      await connectMySQL();

      const origAuth = sequelize.authenticate;
      const origExit = process.exit;
      let exitCode = null;

      try {
        sequelize.authenticate = async () => {
          throw new Error("MySQL Down");
        };
        process.exit = (code) => {
          exitCode = code;
        };

        await connectMySQL();
        assert.equal(exitCode, 1);
      } finally {
        sequelize.authenticate = origAuth;
        process.exit = origExit;
      }
    });
  });
});
