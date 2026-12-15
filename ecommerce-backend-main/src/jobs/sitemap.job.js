const { Queue, Worker } = require("bullmq");
const { bullConnection, redisClient } = require("../config/redis");
const seoService = require("../modules/seo/seo.service");

const sitemapQueue = new Queue("sitemap-generation", {
  connection: bullConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: 10,
    removeOnFail: 50,
  },
});

const sitemapWorker = new Worker(
  "sitemap-generation",
  async () => {
    console.log("🔄 Generating sitemap in the background...");
    const xml = await seoService.generateSitemap(seoService.resolveBaseUrl());
    await redisClient.set("sitemap_xml", xml, "EX", 25 * 60 * 60);
    console.log("✅ The sitemap was successfully created and cached.");
  },
  { connection: bullConnection },
);

sitemapWorker.on("failed", (job, error) => {
  console.error(`❌ Sitemap job error: ${error.message}`);
});

sitemapQueue
  .upsertJobScheduler(
    "generate-sitemap",
    { pattern: "0 0 * * *" },
    { name: "generate-sitemap", data: {} },
  )
  .catch((error) =>
    console.error(`❌ Sitemap scheduler error: ${error.message}`),
  );

sitemapQueue.worker = sitemapWorker;
module.exports = sitemapQueue;
