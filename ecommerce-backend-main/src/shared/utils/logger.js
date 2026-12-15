const winston = require("winston");
const path = require("path");
const env = require("../../config/env");

const customFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.errors({ stack: true }), // stack trace کامل رو لاگ می‌کنه
  winston.format.printf(({ timestamp, level, message, stack }) => {
    return `[${timestamp}] ${level.toUpperCase()}: ${stack || message}`;
  }),
);

const logger = winston.createLogger({
  level: env.NODE_ENV === "production" ? "warn" : "info",
  format: customFormat,
  transports: [
    new winston.transports.File({
      filename: path.join(__dirname, "../../../logs/error.log"),
      level: "error",
      maxsize: 5 * 1024 * 1024, // حداکثر ۵ مگابایت
      maxFiles: 5, // حداکثر ۵ فایل نگه داره
    }),
    new winston.transports.File({
      filename: path.join(__dirname, "../../../logs/combined.log"),
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
});

if (env.NODE_ENV !== "production") {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple(),
      ),
    }),
  );
}

module.exports = logger;
