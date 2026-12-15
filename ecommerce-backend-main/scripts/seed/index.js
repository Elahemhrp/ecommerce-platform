/**
 * دادهٔ تستی فروشگاه: دسته‌بندی‌ها، ویژگی‌ها، ۷۲ محصول با تصویر، نظرات و چند کد تخفیف.
 * همه‌چیز از طریق سرویس‌های خود پروژه ساخته می‌شود؛ پس slug، اعتبارسنجی ویژگی‌ها و قوانین دیتابیس رعایت می‌شوند.
 *
 *   npm run seed                      افزودن (آنچه از قبل هست دست نمی‌خورد)
 *   npm run seed -- --reset --yes     اول کاتالوگ قبلی (محصول، دسته‌بندی، ویژگی، نظر، تعامل، کد تخفیف) پاک شود
 *   npm run seed -- --no-reviews      بدون نظرات و کاربران تستی
 */
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const env = require("../../src/config/env");
const db = require("../../src/config/db");
const categoryService = require("../../src/modules/category/category.service");
const optionService = require("../../src/modules/option/option.service");
const productService = require("../../src/modules/product/product.service");
const searchService = require("../../src/modules/search/search.service");
const ProductModel = require("../../src/modules/product/product.model");
const CategoryModel = require("../../src/modules/category/category.model");
const OptionModel = require("../../src/modules/option/option.model");
const ReviewModel = require("../../src/modules/review/review.model");
const UserModel = require("../../src/modules/user/user.model");
const DiscountModel = require("../../src/modules/discount/discount.model");

const args = new Set(process.argv.slice(2));
const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, "catalog.json"), "utf8"));
const IMG_SRC = path.join(__dirname, "images");
const IMG_DST = path.join(process.cwd(), "uploads", "products");
const baseUrl = String(env.BASE_URL || `http://localhost:${env.PORT}`).replace(/\/+$/, "");

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null));
const log = (...a) => console.log(...a);

async function reset() {
  if (!args.has("--yes")) {
    console.error("⛔ --reset همهٔ محصولات، دسته‌بندی‌ها، ویژگی‌ها، نظرها و کدهای تخفیف را پاک می‌کند. برای تأیید --yes هم بنویس.");
    process.exit(1);
  }
  const names = ["interactions", "reviews"];
  for (const n of names) {
    try {
      await mongoose.connection.collection(n).deleteMany({});
    } catch {}
  }
  await Promise.all([ProductModel.deleteMany({}), OptionModel.deleteMany({}), CategoryModel.deleteMany({}), DiscountModel.deleteMany({})]);
  log("🧹 کاتالوگ قبلی پاک شد.");
}

async function seedCategories() {
  const ids = {};
  for (const c of catalog.categories) {
    const parent = c.parent ? ids[c.parent] : null;
    let doc = await CategoryModel.findOne({ title: c.title, parent: parent ?? null });
    if (!doc) {
      doc = await categoryService.createCategory(
        clean({ title: c.title, description: c.description, order: c.order, parent: parent ? String(parent) : undefined, metaTitle: `${c.title} | زرین‌شاپ`.slice(0, 60), metaDescription: c.description?.slice(0, 160) }),
      );
      log(`  + دسته‌بندی: ${c.title}`);
    }
    ids[c.key] = doc._id;
  }
  return ids;
}

async function seedOptions(catIds) {
  let created = 0;
  for (const o of catalog.options) {
    const category = catIds[o.category];
    if (await OptionModel.findOne({ category, key: o.key })) continue;
    try {
      await optionService.createOption(clean({ category: String(category), key: o.key, title: o.title, type: o.type, values: o.values, unit: o.unit, min: o.min, max: o.max, required: o.required, isFilterable: o.isFilterable, order: o.order, guide: o.guide }));
      created++;
    } catch (err) {
      log(`  ! ویژگی «${o.title}» (${o.category}) ساخته نشد: ${err.message}`);
    }
  }
  log(`  + ${created} ویژگی`);
}

function fillRequired(defs, options) {
  const out = { ...options };
  const known = new Set(defs.map((d) => d.key));
  for (const k of Object.keys(out)) if (!known.has(k)) delete out[k];
  for (const d of defs) {
    if (!d.required || out[d.key] !== undefined) continue;
    if (d.type === "select") out[d.key] = d.values?.[0];
    else if (d.type === "multiselect") out[d.key] = [d.values?.[0]];
    else if (d.type === "number") out[d.key] = d.min ?? 0;
    else if (d.type === "boolean") out[d.key] = false;
    else out[d.key] = "-";
  }
  return out;
}

async function seedProducts(catIds) {
  fs.mkdirSync(IMG_DST, { recursive: true });
  const defCache = new Map();
  const idByPid = {};
  let created = 0;
  for (const p of catalog.products) {
    const categoryId = catIds[p.category];
    const existing = await ProductModel.findOne({ title: p.title }).select("_id").lean();
    if (existing) {
      idByPid[p.id] = existing._id;
      continue;
    }
    if (!defCache.has(p.category)) defCache.set(p.category, await optionService.getCategoryOptions(String(categoryId)));
    const images = p.images.map((f) => {
      const name = `seed-${f}`;
      fs.copyFileSync(path.join(IMG_SRC, f), path.join(IMG_DST, name));
      return `${baseUrl}/uploads/products/${name}`;
    });
    try {
      const doc = await productService.createProduct({
        title: p.title, description: p.description, price: p.price, stock: p.stock, categoryId: String(categoryId),
        images, tags: p.tags, options: fillRequired(defCache.get(p.category), p.options),
        metaTitle: p.metaTitle, metaDescription: p.metaDescription, viewCount: p.viewCount, purchaseCount: p.purchaseCount,
      });
      idByPid[p.id] = doc._id;
      created++;
    } catch (err) {
      log(`  ! «${p.title}» ساخته نشد: ${err.message}`);
    }
  }
  log(`  + ${created} محصول (${catalog.products.length - created} مورد از قبل بود یا خطا داشت)`);
  return idByPid;
}

async function seedReviews(idByPid) {
  const users = [];
  for (let i = 0; i < 10; i++) {
    const phoneNumber = `09900000${String(i).padStart(3, "0")}`;
    let u = await UserModel.findOne({ phoneNumber });
    if (!u) u = await UserModel.create({ phoneNumber, firstName: "کاربر", lastName: `تستی ${i + 1}`, role: "user" });
    users.push(u);
  }
  let made = 0;
  for (const r of catalog.reviews) {
    const productId = idByPid[r.product];
    if (!productId) continue;
    try {
      await ReviewModel.create({ productId, userId: users[r.reviewer]._id, rating: r.rating, comment: r.comment, status: "approved", isVerifiedPurchase: r.verified, likes: Math.floor(Math.random() * 12) });
      made++;
    } catch {
      /* نظر تکراری همان کاربر/محصول */
    }
  }
  log(`  + ${made} نظر تأییدشده`);
}

async function seedDiscounts() {
  let made = 0;
  for (const d of catalog.discounts) {
    if (await DiscountModel.findOne({ code: d.code })) continue;
    await DiscountModel.create({ code: d.code, type: d.type, value: d.value, maxDiscount: d.type === "percentage" ? d.maxDiscount : undefined, minOrderAmount: d.minOrderAmount, maxUses: d.maxUses, expiresAt: new Date(Date.now() + d.days * 86400000) });
    made++;
  }
  log(`  + ${made} کد تخفیف (${catalog.discounts.map((d) => d.code).join("، ")})`);
}

(async () => {
  await db.connect();
  if (args.has("--reset")) await reset();
  log("📂 دسته‌بندی‌ها");
  const catIds = await seedCategories();
  log("⚙️  ویژگی‌ها");
  await seedOptions(catIds);
  log("🛍️  محصولات");
  const idByPid = await seedProducts(catIds);
  if (!args.has("--no-reviews")) {
    log("⭐ نظرات");
    await seedReviews(idByPid);
  }
  log("🏷️  کدهای تخفیف");
  await seedDiscounts();

  if (searchService.isEnabled()) {
    log("🔎 ایندکس جستجو");
    const r = await searchService.reindexAll().catch((e) => ({ error: e.message }));
    log("  ", r);
  }
  log("✅ تمام شد.");
  await mongoose.disconnect();
  process.exit(0);
})().catch((err) => {
  console.error("❌ seed ناموفق:", err);
  process.exit(1);
});
