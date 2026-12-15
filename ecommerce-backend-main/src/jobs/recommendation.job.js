const { Worker } = require("bullmq");
const { bullConnection } = require("../config/redis");
const recommendationService = require("../modules/recommendation/recommendation.service");
const logger = require("../shared/utils/logger");

const recommendationWorker = new Worker(
  "recommendation-update",
  async (job) => {
    const { userId } = job.data;
    logger.info(`Recommendation update for user ${userId}`);
    await recommendationService.generateRecommendations(userId);
  },
  {
    connection: bullConnection,
    concurrency: 2, // هر job کل collection تعاملات را می‌خواند
  },
);

recommendationWorker.on("completed", (job) => {
  logger.info(`Recommendation job ${job.id} completed`);
});

recommendationWorker.on("failed", (job, error) => {
  logger.error(`Recommendation job ${job?.id} failed: ${error.message}`);
});

recommendationWorker.on("error", (error) => {
  logger.error(`Recommendation worker error: ${error.message}`);
});

module.exports = recommendationWorker;
