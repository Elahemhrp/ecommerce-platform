const mongoose = require("mongoose");
const dotenv = require(`dotenv`);
dotenv.config();

class Database {
  constructor() {
    this.uri = process.env.MONGO_URI;
    this.isConnected = false;
  }

  async connect() {
    if (this.isConnected) return;
    try {
      await mongoose.connect(this.uri);
      this.isConnected = true;
      console.log(`✅ MongoDB Connected: ${mongoose.connection.host}`);
    } catch (error) {
      console.error("❌ MongoDB Connection Error:", error.message);
      process.exit(1);
    }
  }
}

module.exports = new Database();
