const Redis = require("ioredis");
const env = require("./env");

const redisClient = new Redis(env.REDIS_URL || "redis://127.0.0.1:6379", {
  maxRetriesPerRequest: null, // برای BullMQ ضروریه
  retryStrategy(times) {
    if (times > 3) return null; // بعد از ۳ بار تلاش، دیگه retry نکن
    return Math.min(times * 500, 2000);
  },
});

const bullConnection = new Redis(env.REDIS_URL || "redis://127.0.0.1:6379", {
  maxRetriesPerRequest: null,
});

redisClient.on("connect", () => {
  console.log("✅ Redis Connected");
});

redisClient.on("error", (error) => {
  console.error("❌ Redis Connection Error:", error.message);
});

bullConnection.on("error", (error) => {
  console.error("❌ Bull Redis Connection Error:", error.message);
});

module.exports = { redisClient, bullConnection };
