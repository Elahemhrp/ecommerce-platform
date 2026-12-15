const {
  closeAllConnections,
  ensureTestMySQLDatabase,
} = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const axios = require("axios");
const app = require("../src/app");

const UserModel = require("../src/modules/user/user.model");
const CategoryModel = require("../src/modules/category/category.model");
const ProductModel = require("../src/modules/product/product.model");
const { Order, OrderItem } = require("../src/modules/order/order.model");
const PaymentModel = require("../src/modules/payment/payment.model");
const { sequelize } = require("../src/config/db.mysql");
const { signToken } = require("../src/shared/utils/token.util");
const { redisClient } = require("../src/config/redis");

describe("۲۸. گیرنده‌ی سفارش: شماره تماس، توضیحات و آدرس‌های مستقل از پروفایل", () => {
  let user;
  let token;
  let product;
  let originalAxiosPost;
  let seq = 8000;

  const addToCart = () =>
    request(app)
      .post("/api/cart")
      .set("Authorization", `Bearer ${token}`)
      .send({ productId: product._id.toString(), quantity: 1 });

  const checkout = (body) =>
    request(app)
      .post("/api/orders/checkout")
      .set("Authorization", `Bearer ${token}`)
      .send(body);

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await ensureTestMySQLDatabase();
    // ستون‌های جدید recipientName / recipientPhone / deliveryNote را به جدول قدیمی اضافه می‌کند
    await sequelize.sync({ alter: true });

    originalAxiosPost = axios.post;
    axios.post = async (url) => {
      if (url.includes("request.json")) {
        seq += 1;
        return {
          data: { data: { code: 100, authority: `A00000000000000${seq}` } },
        };
      }
      throw new Error("Unexpected URL");
    };

    await PaymentModel.destroy({ where: {} });
    await OrderItem.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      redisClient.flushdb(),
    ]);

    // کاربر با نام، آدرس و لوکیشن ذخیره‌شده در پروفایل
    user = await UserModel.create({
      phoneNumber: "09121400001",
      firstName: "الهه",
      lastName: "محرم‌پور",
      role: "user",
      location: {
        type: "Point",
        coordinates: [51.389, 35.6892],
        address: "تهران، ولیعصر",
        city: "تهران",
        province: "تهران",
        postalCode: "1234567890",
      },
    });
    token = signToken(user._id);

    const cat = await CategoryModel.create({ title: "ماوس", slug: "mouse" });
    product = await ProductModel.create({
      title: "ماوس گیمینگ",
      slug: "gaming-mouse",
      description: "ماوس",
      price: 1000000,
      stock: 20,
      categoryId: cat._id,
    });
  });

  after(async () => {
    axios.post = originalAxiosPost;
    await PaymentModel.destroy({ where: {} });
    await OrderItem.destroy({ where: {} });
    await Order.destroy({ where: {} });
    await Promise.all([
      UserModel.deleteMany({}),
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      redisClient.flushdb(),
    ]);
    await closeAllConnections();
  });

  it("recipientPhone (با ارقام فارسی) و note را می‌پذیرد و روی سفارش ذخیره می‌کند", async () => {
    await addToCart();
    const res = await checkout({
      shippingType: "normal",
      firstName: "مریم",
      lastName: "رضایی",
      recipientPhone: "۰۹۱۲۳۴۵۶۷۸۹",
      note: "  لطفا قبل از تحویل تماس بگیرید  ",
      address: "شیراز، بلوار چمران، پلاک ۱۰",
      city: "شیراز",
      province: "فارس",
      postalCode: "7134567890",
    });
    assert.equal(res.statusCode, 200);

    const order = await request(app)
      .get(`/api/orders/my-orders/${res.body.data.orderId}`)
      .set("Authorization", `Bearer ${token}`);
    assert.equal(order.statusCode, 200);
    assert.equal(order.body.data.recipientPhone, "09123456789");
    assert.equal(order.body.data.recipientName, "مریم رضایی");
    assert.equal(order.body.data.deliveryNote, "لطفا قبل از تحویل تماس بگیرید");
  });

  it("نام گیرنده‌ی آدرس دیگر، نام حساب کاربر را عوض نمی‌کند", async () => {
    const fresh = await UserModel.findById(user._id);
    assert.equal(fresh.firstName, "الهه");
    assert.equal(fresh.lastName, "محرم‌پور");
  });

  it("وقتی آدرس در body آمده، مختصات پروفایل روی آن نمی‌نشیند", async () => {
    await addToCart();
    const res = await checkout({
      shippingType: "normal",
      firstName: "مریم",
      lastName: "رضایی",
      recipientPhone: "09123456789",
      address: "اصفهان، چهارباغ، پلاک ۵",
      city: "اصفهان",
      province: "اصفهان",
      postalCode: "8134567890",
    });
    assert.equal(res.statusCode, 200);

    const order = await Order.findByPk(res.body.data.orderId);
    assert.equal(order.deliveryLatitude, null);
    assert.equal(order.deliveryLongitude, null);
    assert.equal(order.deliveryCity, "اصفهان");
  });

  it("وقتی فقط shippingType آمده از لوکیشن پروفایل و شماره‌ی حساب استفاده می‌کند", async () => {
    await addToCart();
    const res = await checkout({ shippingType: "normal" });
    assert.equal(res.statusCode, 200);

    const order = await Order.findByPk(res.body.data.orderId);
    assert.equal(order.deliveryCity, "تهران");
    assert.ok(Math.abs(order.deliveryLatitude - 35.6892) < 0.001);
    assert.equal(order.recipientPhone, "09121400001");
    assert.equal(order.deliveryNote, null);
  });

  it("شماره‌ی گیرنده‌ی نامعتبر و توضیحات بلند را با 400 رد می‌کند", async () => {
    await addToCart();
    const badPhone = await checkout({
      shippingType: "normal",
      recipientPhone: "12345",
    });
    assert.equal(badPhone.statusCode, 400);
    assert.ok(badPhone.body.message.includes("شماره تماس گیرنده"));

    const longNote = await checkout({
      shippingType: "normal",
      note: "x".repeat(501),
    });
    assert.equal(longNote.statusCode, 400);
  });
});
