const { closeAllConnections } = require("./test-helper");

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");

const CategoryModel = require("../src/modules/category/category.model");
const ProductModel = require("../src/modules/product/product.model");
const { redisClient } = require("../src/config/redis");

describe("۲۲. تست سئو: sitemap.xml و robots.txt", () => {
  let activeCat;
  let inactiveCat;
  let inStock;
  let outOfStock;
  const stamp = Date.now();

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }
    await Promise.all([
      CategoryModel.deleteMany({}),
      ProductModel.deleteMany({}),
      redisClient.del("sitemap_xml"),
    ]);

    activeCat = await CategoryModel.create({
      title: "فعال",
      slug: `active-${stamp}`,
    });
    inactiveCat = await CategoryModel.create({
      title: "غیرفعال",
      slug: `inactive-${stamp}`,
      isActive: false,
    });

    const base = {
      description: "توضیحات کافی برای محصول تست",
      price: 1000000,
    };
    inStock = await ProductModel.create({
      ...base,
      title: "محصول موجود",
      slug: `in-stock-${stamp}`,
      stock: 3,
      categoryId: activeCat._id,
    });
    outOfStock = await ProductModel.create({
      ...base,
      title: "محصول ناموجود",
      slug: `out-of-stock-${stamp}`,
      stock: 0,
      categoryId: activeCat._id,
    });
  });

  after(async () => {
    await closeAllConnections();
  });

  it("باید sitemap.xml را با هدر XML بدهد و فقط دسته‌های فعال و محصولات موجود را داشته باشد", async () => {
    const res = await request(app).get("/sitemap.xml");

    assert.equal(res.statusCode, 200);
    assert.match(res.headers["content-type"], /application\/xml/);
    assert.ok(res.text.includes(`/category/${activeCat.slug}`));
    assert.ok(res.text.includes(`/product/${inStock.slug}`));
    assert.ok(!res.text.includes(`/category/${inactiveCat.slug}`));
    assert.ok(!res.text.includes(`/product/${outOfStock.slug}`));
  });

  it("باید نتیجه sitemap را در Redis کش کند", async () => {
    await request(app).get("/sitemap.xml");
    const cached = await redisClient.get("sitemap_xml");
    assert.ok(cached);
    assert.ok(cached.includes(`/product/${inStock.slug}`));
  });

  it("باید در درخواست بعدی از کش استفاده کند (محصول تازه در sitemap کش‌شده نیست)", async () => {
    const newProduct = await ProductModel.create({
      title: "محصول تازه",
      slug: `fresh-${stamp}`,
      description: "توضیحات کافی برای محصول تازه",
      price: 2000000,
      stock: 1,
      categoryId: activeCat._id,
    });

    const res = await request(app).get("/sitemap.xml");
    assert.equal(res.statusCode, 200);
    assert.ok(!res.text.includes(`/product/${newProduct.slug}`));
  });

  it("باید robots.txt را با قانون‌های اصلی و آدرس sitemap بدهد", async () => {
    const res = await request(app).get("/robots.txt");

    assert.equal(res.statusCode, 200);
    assert.match(res.headers["content-type"], /text\/plain/);
    assert.ok(res.text.includes("Disallow: /api/"));
    assert.ok(res.text.includes("Sitemap:"));
  });
});
