const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const { Order } = require("../src/modules/order/order.model");
const { Ticket, Message } = require("../src/modules/support/support.model");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۱۷. تست پیشرفته پشتیبانی: اتصال به سفارش (orderId)، وضعیت خوانده‌شدن (isRead) و بستن توسط ادمین", () => {
  let adminToken;
  let user1;
  let user1Token;
  let user2;
  let user2Token;
  let user1Order;
  let ticketId;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await ensureTestMySQLDatabase();
    await ensureTestMySQLDatabase();
    await sequelize.sync();
    await Message.destroy({ where: {} });
    await Ticket.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await UserModel.deleteMany({});

    const admin = await UserModel.create({
      phoneNumber: "09121700001",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    user1 = await UserModel.create({
      phoneNumber: "09121700002",
      firstName: "حسین",
      lastName: "علوی",
      role: "user",
    });
    user1Token = signToken(user1._id);

    user2 = await UserModel.create({
      phoneNumber: "09121700003",
      role: "user",
    });
    user2Token = signToken(user2._id);

    user1Order = await Order.create({
      userId: user1._id.toString(),
      totalAmount: 5000000,
      finalAmount: 5035000,
      status: "processing",
      paymentStatus: "success",
      shippingType: "normal",
    });
  });

  after(async () => {
    await Message.destroy({ where: {} });
    await Ticket.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await UserModel.deleteMany({});
    await closeAllConnections();
  });

  it("باید وقتی کاربر می‌خواهد برای سفارشِ کاربر دیگر تیکت ثبت کند خطای 404 بدهد", async () => {
    const res = await request(app)
      .post("/api/support")
      .set("Authorization", `Bearer ${user2Token}`)
      .send({
        subject: "پیگیری سفارش دیگران",
        text: "تلاش برای ثبت تیکت با شناسه سفارش کاربر اول",
        orderId: user1Order.id,
      });

    assert.equal(res.statusCode, 404);
  });

  it("باید تیکت متصل به سفارش خود کاربر را بسازد و با مشاهده تیکت توسط ادمین، پیام کاربر را isRead: true کند", async () => {
    const createRes = await request(app)
      .post("/api/support")
      .set("Authorization", `Bearer ${user1Token}`)
      .send({
        subject: "تاخیر در ارسال سفارش من",
        text: "سلام، سفارش من هنوز ارسال نشده است.",
        category: "order",
        priority: "critical",
        orderId: user1Order.id,
      });

    assert.equal(createRes.statusCode, 201);
    ticketId = createRes.body.data.id;

    // ۱. بار اول که ادمین تیکت را باز می‌کند، در پاسخ فعلی isRead هنوز false است، اما در دیتابیس true می‌شود
    const firstView = await request(app)
      .get(`/api/support/admin/${ticketId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(firstView.statusCode, 200);
    assert.equal(firstView.body.data.messages[0].isRead, false);

    // ۲. بار دوم که باز می‌شود، isRead باید true شده باشد
    const secondView = await request(app)
      .get(`/api/support/admin/${ticketId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(secondView.body.data.messages[0].isRead, true);
  });

  it("باید فیلترهای لیست تیکت‌های کاربر (search, category, orderId) و بستن تیکت توسط ادمین (/admin/:id/close) کار کند", async () => {
    const myList = await request(app)
      .get(`/api/support?category=order&orderId=${user1Order.id}&search=تاخیر`)
      .set("Authorization", `Bearer ${user1Token}`);

    assert.equal(myList.statusCode, 200);
    assert.equal(myList.body.data.length, 1);

    const adminClose = await request(app)
      .patch(`/api/support/admin/${ticketId}/close`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(adminClose.statusCode, 200);

    const verifyClosed = await request(app)
      .get(`/api/support/${ticketId}`)
      .set("Authorization", `Bearer ${user1Token}`);
    assert.equal(verifyClosed.body.data.status, "closed");
    assert.ok(verifyClosed.body.data.closedAt);
  });
});
