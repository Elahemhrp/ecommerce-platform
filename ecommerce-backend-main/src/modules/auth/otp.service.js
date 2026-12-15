const crypto = require("crypto");
const createError = require("http-errors");
const { redisClient } = require("../../config/redis");
const env = require("../../config/env");

const OTP_TTL_SECONDS = 120;
const RESEND_AFTER_SECONDS = 60;
const MAX_VERIFY_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = env.NODE_ENV === "development" ? 100 : 5;
const HOUR_SECONDS = 900;

const MESSAGES = {
  auth: (code) => `کد تایید شما: ${code}`,
  reset: (code) => `کد بازیابی رمز عبور شما: ${code}`,
};

class OtpService {
  #key(purpose, phoneNumber) {
    if (!MESSAGES[purpose]) throw new Error(`Unknown OTP purpose: ${purpose}`);
    return `otp:${purpose}:${phoneNumber}`;
  }

  #safeEqual(a, b) {
    const left = Buffer.from(String(a));
    const right = Buffer.from(String(b));
    return left.length === right.length && crypto.timingSafeEqual(left, right);
  }

  async #sendSms(phoneNumber, code, purpose) {
    if (env.NODE_ENV === "development") {
      console.log(`📱 OTP (${purpose}) for ${phoneNumber}: ${code}`);
      return;
    }

    const Kavenegar = require("kavenegar");
    const api = Kavenegar.KavenegarApi({ apikey: env.KAVENEGAR_API_KEY });

    await new Promise((resolve, reject) => {
      api.Send(
        {
          message: MESSAGES[purpose](code),
          sender: "10004346",
          receptor: phoneNumber,
        },
        (response, status) => {
          if (status === 200) resolve(response);
          else reject(createError.BadGateway("خطا در ارسال پیامک"));
        },
      );
    });
  }

  // deliver=false: همه محدودیت‌ها مثل ارسال واقعی اعمال می‌شوند ولی پیامکی نمی‌رود
  // (برای بازیابی رمز شماره ثبت‌نام‌نشده، تا ثبت‌نام بودن شماره لو نرود)
  async send(phoneNumber, purpose = "auth", { deliver = true } = {}) {
    const key = this.#key(purpose, phoneNumber);

    const ttl = await redisClient.ttl(key);
    const waitSeconds = ttl - (OTP_TTL_SECONDS - RESEND_AFTER_SECONDS);
    if (waitSeconds > 0) {
      throw createError.TooManyRequests(
        `لطفاً ${waitSeconds} ثانیه دیگر دوباره درخواست کد بدهید`,
      );
    }

    const sendsKey = `${key}:sends`;
    const sends = await redisClient.incr(sendsKey);

    // اعمال محدودیت ۱۵ دقیقه‌ای
    if (sends === 1 || (await redisClient.ttl(sendsKey)) < 0) {
      await redisClient.expire(sendsKey, HOUR_SECONDS);
    }

    // اگر از ۵ بار بیشتر شد:
    if (sends > MAX_SENDS_PER_HOUR) {
      const remainingSeconds = await redisClient.ttl(sendsKey);
      const remainingMinutes = Math.ceil(remainingSeconds / 60); // تبدیل به دقیقه و رند کردن به بالا

      throw createError.TooManyRequests(
        `تعداد درخواست‌ها بیش از حد مجاز است. لطفاً ${remainingMinutes} دقیقه دیگر دوباره تلاش کنید.`,
      );
    }

    // مقدار "x" هیچ‌وقت با کد عددی یکی نمی‌شود
    const code = deliver ? String(crypto.randomInt(10000, 100000)) : "x";

    await redisClient
      .multi()
      .set(key, code, "EX", OTP_TTL_SECONDS)
      .del(`${key}:attempts`)
      .exec();

    if (deliver) {
      try {
        await this.#sendSms(phoneNumber, code, purpose);
      } catch (error) {
        await redisClient.del(key);
        await redisClient.decr(sendsKey).catch(() => {});
        throw error;
      }
    }

    return {
      expiresInSeconds: OTP_TTL_SECONDS,
      resendAfterSeconds: RESEND_AFTER_SECONDS,
      ...(env.NODE_ENV === "development" && deliver && { otp: code }),
    };
  }

  async verify(phoneNumber, code, purpose = "auth") {
    const key = this.#key(purpose, phoneNumber);

    const saved = await redisClient.get(key);
    if (!saved) {
      throw createError.BadRequest(
        "کد تایید منقضی شده یا درخواست داده نشده است",
      );
    }

    if (!this.#safeEqual(saved, code)) {
      const attemptsKey = `${key}:attempts`;
      const attempts = await redisClient.incr(attemptsKey);
      if (attempts === 1)
        await redisClient.expire(attemptsKey, OTP_TTL_SECONDS);

      if (attempts >= MAX_VERIFY_ATTEMPTS) {
        await redisClient.del(key, attemptsKey);
        throw createError.TooManyRequests(
          "تعداد تلاش‌های اشتباه زیاد بود. یک کد جدید درخواست بدهید",
        );
      }
      throw createError.BadRequest("کد تایید اشتباه است");
    }

    // فقط یک درخواست می‌تواند کد را مصرف کند
    const removed = await redisClient.del(key);
    if (removed === 0) {
      throw createError.BadRequest("این کد قبلاً استفاده شده است");
    }
    await redisClient.del(`${key}:attempts`);
    return true;
  }
}

module.exports = new OtpService();
