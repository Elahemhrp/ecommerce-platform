const { Queue } = require("bullmq");
const { bullConnection } = require("../config/redis");

const recommendationQueue = new Queue("recommendation-update", {
  connection: bullConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

module.exports = { recommendationQueue };
