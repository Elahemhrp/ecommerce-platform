// Must be loaded first in every test file
process.env.NODE_ENV = "development";
require("dotenv").config({ quiet: true });

// Isolate MongoDB, Redis and MySQL from development data
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/ecommerce_test_db";
process.env.REDIS_URL = "redis://127.0.0.1:6379/15";
process.env.MYSQL_DB = "ecommerce_test_db";

const mysql = require("mysql2/promise");

async function ensureTestMySQLDatabase() {
  const rawHost = process.env.MYSQL_HOST || "127.0.0.1";
  const host = rawHost.includes("process.env")
    ? "127.0.0.1"
    : rawHost.replace(/["',]/g, "").trim();

  const connection = await mysql.createConnection({
    host,
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASS || "",
  });
  try {
    await connection.query(
      "CREATE DATABASE IF NOT EXISTS `ecommerce_test_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
  } finally {
    await connection.end();
  }
}
// Polls until the check returns a truthy value (for fire-and-forget side effects)
async function waitFor(checkFn, { timeout = 3000, interval = 25 } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const result = await checkFn();
    if (result) return result;
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error(`waitFor timed out after ${timeout}ms`);
}

// Closes every connection the process may have opened
async function closeAllConnections() {
  const mongoose = require("mongoose");
  const { sequelize } = require("../src/config/db.mysql");
  const { redisClient, bullConnection } = require("../src/config/redis");
  const { recommendationQueue } = require("../src/jobs");

  await recommendationQueue.close().catch(() => {});
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close().catch(() => {});
  }
  await sequelize.close().catch(() => {});
  if (redisClient.status !== "end") await redisClient.quit().catch(() => {});
  if (bullConnection.status !== "end") {
    await bullConnection.quit().catch(() => {});
  }
}

module.exports = { ensureTestMySQLDatabase, waitFor, closeAllConnections };
