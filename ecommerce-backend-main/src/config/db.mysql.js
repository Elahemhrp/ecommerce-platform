const { Sequelize } = require("sequelize");
const env = require("./env");

const sequelize = new Sequelize(env.MYSQL_DB, env.MYSQL_USER, env.MYSQL_PASS, {
  host: env.MYSQL_HOST,
  dialect: "mysql",
  logging: false,
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
});

const connectMySQL = async () => {
  try {
    await sequelize.authenticate();
    console.log("✅ MySQL Connected (Sequelize)");

    if (env.NODE_ENV === "development") {
      await sequelize.sync({ alter: true });
    }
  } catch (error) {
    console.error("❌ MySQL Connection Error:", error.message);
    process.exit(1);
  }
};

module.exports = { sequelize, connectMySQL };
