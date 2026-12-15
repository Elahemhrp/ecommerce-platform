const app = require("./src/app");
const db = require("./src/config/db");
const env = require("./src/config/env");
const { connectMySQL } = require("./src/config/db.mysql");
const { redisClient } = require("./src/config/redis");

class Server {
  static async start() {
    try {
      await db.connect();
      await connectMySQL();

      require("./src/jobs/recommendation.job");
      require("./src/jobs/sitemap.job");
      require("./src/jobs/order.job");
      require("./src/jobs/search.job");

      app.listen(env.PORT, () => {
        console.log(
          `🚀 Server running in ${env.NODE_ENV} mode on port ${env.PORT}`,
        );
      });
    } catch (error) {
      console.error("❌ Failed to start the server:", error.message);
      process.exit(1);
    }
  }

  static async shutdown() {
    console.log("🔄 Shutting down gracefully...");
    await redisClient.quit();
    process.exit(0);
  }
}

Server.start();

process.on("SIGTERM", Server.shutdown);
process.on("SIGINT", Server.shutdown);
