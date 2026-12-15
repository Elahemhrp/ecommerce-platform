const { closeAllConnections, waitFor, ensureTestMySQLDatabase } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const { Ticket, Message } = require("../src/modules/support/support.model");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient, bullConnection } = require("../src/config/redis");
const { recommendationQueue } = require("../src/jobs");

describe("۹. تست جامع سیستم تیکت پشتیبانی (Support Module)", () => {
  let adminToken;
  let user1Token;
  let user2Token;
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
    await UserModel.deleteMany({});

    const admin = await UserModel.create({
      phoneNumber: "09129000001",
      password: "adminPassword123",
      firstName: "پشتیبان",
      lastName: "سیستم",
      role: "admin",
    });
    adminToken = signToken(admin._id);

    const user1 = await UserModel.create({
      phoneNumber: "09129000002",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "اول",
      role: "user",
    });
    user1Token = signToken(user1._id);

    const user2 = await UserModel.create({
      phoneNumber: "09129000003",
      password: "userPassword123",
      firstName: "کاربر",
      lastName: "دوم",
      role: "user",
    });
    user2Token = signToken(user2._id);
  });

  after(async () => {
    await Message.destroy({ where: {} });
    await Ticket.destroy({ where: {} });
    await UserModel.deleteMany({});
    await closeAllConnections();
  });

  it("باید تیکت جدید به همراه پیام اول را با وضعیت open ثبت کند (201)", async () => {
    const res = await request(app)
      .post("/api/support")
      .set("Authorization", `Bearer ${user1Token}`)
      .send({
        subject: "سوال درباره زمان ارسال سفارش",
        text: "سلام، سفارش من چه روزی تحویل پست داده می‌شود؟",
        priority: "high",
        category: "order",
      });

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.data.status, "open");
    assert.equal(res.body.data.priority, "high");
    ticketId = res.body.data.id;
  });

  it("نباید به کاربر دیگر اجازه مشاهده یا پاسخ به تیکت کاربر اول را بدهد (404)", async () => {
    const res = await request(app)
      .get(`/api/support/${ticketId}`)
      .set("Authorization", `Bearer ${user2Token}`);

    assert.equal(res.statusCode, 404);
  });

  it("باید با پاسخ ادمین (/admin/:id/reply) وضعیت تیکت را به answered تغییر دهد", async () => {
    // ابتدا ادمین لیست همه تیکت‌ها را همراه با اطلاعات کاربر از MongoDB می‌بیند
    const listRes = await request(app)
      .get("/api/support/admin/all?priority=high")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.data.length, 1);
    assert.equal(listRes.body.data[0].user.firstName, "کاربر");

    // پاسخ ادمین
    const replyRes = await request(app)
      .post(`/api/support/admin/${ticketId}/reply`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ text: "سلام، فردا صبح تحویل پست پیشتاز می‌شود." });

    assert.equal(replyRes.statusCode, 201);
    assert.equal(replyRes.body.data.senderRole, "admin");

    const checkTicket = await request(app)
      .get(`/api/support/${ticketId}`)
      .set("Authorization", `Bearer ${user1Token}`);
    assert.equal(checkTicket.body.data.status, "answered");
    assert.equal(checkTicket.body.data.messages.length, 2);
  });

  it("باید با ارسال پیام جدید توسط کاربر (/:id/messages) وضعیت تیکت به pending برود", async () => {
    const msgRes = await request(app)
      .post(`/api/support/${ticketId}/messages`)
      .set("Authorization", `Bearer ${user1Token}`)
      .send({ text: "خیلی ممنون از پیگیری سریع شما!" });

    assert.equal(msgRes.statusCode, 201);

    const checkTicket = await request(app)
      .get(`/api/support/admin/${ticketId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(checkTicket.body.data.status, "pending");
  });

  it("باید پس از بستن تیکت (/:id/close)، از ارسال پیام جدید در آن جلوگیری کند (400)", async () => {
    const closeRes = await request(app)
      .patch(`/api/support/${ticketId}/close`)
      .set("Authorization", `Bearer ${user1Token}`);
    assert.equal(closeRes.statusCode, 200);

    const replyAfterClose = await request(app)
      .post(`/api/support/${ticketId}/messages`)
      .set("Authorization", `Bearer ${user1Token}`)
      .send({ text: "پیام بعد از بسته شدن" });

    assert.equal(replyAfterClose.statusCode, 400);
    assert.ok(replyAfterClose.body.message.includes("بسته شده"));
  });
});
