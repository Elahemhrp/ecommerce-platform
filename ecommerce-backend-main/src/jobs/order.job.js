const { Queue, Worker } = require("bullmq");
const { bullConnection } = require("../config/redis");
const orderService = require("../modules/order/order.service");
const logger = require("../shared/utils/logger");

const orderQueue = new Queue("order-maintenance", {
  connection: bullConnection,
  defaultJobOptions: { removeOnComplete: 20, removeOnFail: 50 },
});

const orderWorker = new Worker(
  "order-maintenance",
  async () => {
    const { cancelled } = await orderService.cancelExpiredOrders();
    if (cancelled > 0) {
      logger.info(`Cancelled ${cancelled} expired unpaid orders`);
    }
  },
  { connection: bullConnection },
);

orderWorker.on("failed", (job, error) => {
  logger.error(`Order job ${job?.id} failed: ${error.message}`);
});

orderWorker.on("error", (error) => {
  logger.error(`Order worker error: ${error.message}`);
});

orderQueue
  .upsertJobScheduler(
    "cancel-expired-orders",
    { every: 10 * 60 * 1000 },
    { name: "cancel-expired-orders", data: {} },
  )
  .catch((error) => logger.error(`Order queue error: ${error.message}`));

orderQueue.worker = orderWorker;
module.exports = orderQueue;
