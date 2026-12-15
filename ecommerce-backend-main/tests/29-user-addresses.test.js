const { closeAllConnections } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");
const UserModel = require("../src/modules/user/user.model");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient } = require("../src/config/redis");

const addr = (id, extra = {}) => ({
  id,
  title: "خانه",
  recipient: "الهه محرم‌پور",
  phone: "۰۹۱۲۳۴۵۶۷۸۹",
  province: "تهران",
  city: "تهران",
  address: "تهران، خیابان ولیعصر، پلاک ۱۰",
  postalCode: "1234567890",
  latitude: 35.6892,
  longitude: 51.389,
  ...extra,
});

describe("۲۹. دفترچه آدرس کاربر (GET/PUT /api/users/addresses)", () => {
  let user;
  let token;

  const put = (addresses) =>
    request(app)
      .put("/api/users/addresses")
      .set("Authorization", `Bearer ${token}`)
      .send({ addresses });

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await UserModel.deleteMany({});
    user = await UserModel.create({ phoneNumber: "09121500001", role: "user" });
    token = signToken(user._id);
  });

  after(async () => {
    await UserModel.deleteMany({});
    await redisClient.flushdb();
    await closeAllConnections();
  });

  it("بدون توکن 401 می‌دهد", async () => {
    const res = await request(app).get("/api/users/addresses");
    assert.equal(res.statusCode, 401);
  });

  it("لیست خالی برای کاربر جدید", async () => {
    const res = await request(app)
      .get("/api/users/addresses")
      .set("Authorization", `Bearer ${token}`);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data, []);
  });

  it("چند آدرس را ذخیره می‌کند، شماره را نرمال می‌کند و دقیقاً یکی را پیش‌فرض نگه می‌دارد", async () => {
    const res = await put([
      addr("a-1", { isDefault: true }),
      addr("a-2", { title: "محل کار", city: "کرج", isDefault: true }),
    ]);
    assert.equal(res.statusCode, 200);
    const list = res.body.data.addresses;
    assert.equal(list.length, 2);
    assert.equal(list[0].phone, "09123456789");
    assert.equal(list.filter((a) => a.isDefault).length, 1);
    assert.equal(list[0].isDefault, true);
  });

  it("آدرس پیش‌فرض با location حساب کاربر هم‌گام می‌شود", async () => {
    const res = await put([
      addr("a-1"),
      addr("a-2", { city: "کرج", latitude: 35.83, longitude: 50.99, isDefault: true }),
    ]);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.location.city, "کرج");
    assert.deepEqual(res.body.data.location.coordinates, [50.99, 35.83]);
  });

  it("وقتی هیچ‌کدام پیش‌فرض نیست اولی پیش‌فرض می‌شود و لیست خالی همه را پاک می‌کند", async () => {
    const res = await put([addr("b-1"), addr("b-2")]);
    assert.equal(res.body.data.addresses[0].isDefault, true);
    assert.equal(res.body.data.addresses[1].isDefault, false);

    const cleared = await put([]);
    assert.equal(cleared.statusCode, 200);
    assert.deepEqual(cleared.body.data.addresses, []);
  });

  it("ورودی نامعتبر را رد می‌کند", async () => {
    assert.equal((await put([addr("c-1"), addr("c-1")])).statusCode, 400);
    assert.equal((await put([addr("c-2", { postalCode: "123" })])).statusCode, 400);
    assert.equal((await put([addr("c-3", { phone: "12345" })])).statusCode, 400);
    assert.equal((await put([addr("c-4", { address: "" })])).statusCode, 400);
    const eleven = Array.from({ length: 11 }, (_, i) => addr(`d-${i}`));
    assert.equal((await put(eleven)).statusCode, 400);
  });
});
