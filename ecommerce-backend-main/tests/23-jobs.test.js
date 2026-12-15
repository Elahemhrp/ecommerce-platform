const {
  ensureTestMySQLDatabase,
  closeAllConnections,
  waitFor,
} = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const sitemapQueue = require("../src/jobs/sitemap.job");
const orderQueue = require("../src/jobs/order.job");

const findScheduledJob = (queue, name) =>
  waitFor(async () => {
    const list = await queue.getJobSchedulers();
    return (
      list.find(
        (job) => job.name === name || job.key === name || job.id === name,
      ) || null
    );
  });

describe("۲۳. تست زمان‌بندی jobها (BullMQ repeat)", () => {
  before(async () => {
    await ensureTestMySQLDatabase();
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
  });

  after(async () => {
    if (sitemapQueue.worker) await sitemapQueue.worker.close().catch(() => {});
    await sitemapQueue.close().catch(() => {});
    if (orderQueue.worker) await orderQueue.worker.close().catch(() => {});
    await orderQueue.close().catch(() => {});
    await closeAllConnections();
  });

  it("صف‌های سایت‌مپ و سفارش با نام درست ساخته شده‌اند", () => {
    assert.equal(sitemapQueue.name, "sitemap-generation");
    assert.equal(orderQueue.name, "order-maintenance");
  });

  it("job نقشه سایت با الگوی cron هر شب ساعت ۰۰:۰۰ زمان‌بندی شده", async () => {
    const job = await findScheduledJob(sitemapQueue, "generate-sitemap");
    assert.equal(job.pattern, "0 0 * * *");
  });

  it("job لغو سفارش‌های منقضی هر ۱۰ دقیقه (600000ms) تکرار می‌شود", async () => {
    const job = await findScheduledJob(orderQueue, "cancel-expired-orders");
    assert.equal(Number(job.every), 600000);
  });
});
