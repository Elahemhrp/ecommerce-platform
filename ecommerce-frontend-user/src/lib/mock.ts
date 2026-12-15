// @ts-nocheck -- demo-mode mock backend; loosely typed by design
/* In-browser mock backend used in demo mode. Mirrors the REST API contract. */
const oid = (prefix: string, n: number) => (prefix + n.toString(16)).padStart(24, "0").slice(-24);
const U = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&h=900&q=80`;
const PHOTOS: Record<string, string[]> = {
  mobile: ["1678911820864-e2c567c655d7"], laptop: ["1541807084-5c52b6b3adef"], audio: ["1505740420928-5e560c06d30e"], smartwatch: ["1579586337278-3befd40fd17a"],
  android: ["1610945415295-d9bbf067e59c"], iphone: ["1592750475338-74b7b21085ab"], "gaming-laptop": ["1603302576837-37561b2e2302"], ultrabook: ["1611186871348-b1ce696e52c9"],
  headphone: ["1618366712010-f4ae9c647dcb"], speaker: ["1608043152269-423dbba4e7e1"],
  "galaxy-s24-ultra": ["1678911820864-e2c567c655d7", "1610945415295-d9bbf067e59c", "1598327105666-5b89351aff97"],
  "redmi-note-13-pro": ["1598327105666-5b89351aff97", "1585060544812-6b45742d762f", "1511707171634-5f897ff02aa9"],
  "galaxy-a55": ["1585060544812-6b45742d762f", "1598327105666-5b89351aff97", "1610945415295-d9bbf067e59c"],
  "iphone-15-pro-max": ["1592750475338-74b7b21085ab", "1632661674596-df8be070a5c5", "1510557880182-3d4d3cba35a5"],
  "iphone-13": ["1616348436168-de43ad0db179", "1591337676887-a217a6970a8a", "1567581935884-3349723552ca"],
  "rog-strix-g16": ["1603302576837-37561b2e2302", "1612198188060-c7c2a3b66eae", "1525547719571-a2d4ac8945e2"],
  "legion-5-pro": ["1525547719571-a2d4ac8945e2", "1603302576837-37561b2e2302", "1588872657578-7efd1f1555ed"],
  "macbook-air-m3": ["1611186871348-b1ce696e52c9", "1517336714731-489689fd1ca8", "1541807084-5c52b6b3adef"],
  "zenbook-14-oled": ["1593642702821-c8da6771f0c6", "1588872657578-7efd1f1555ed", "1496181133206-80ce9b88a853"],
  "sony-wh1000xm5": ["1618366712010-f4ae9c647dcb", "1505740420928-5e560c06d30e", "1484704849700-f032a568e944"],
  "airpods-pro-2": ["1572569511254-d8f925fe2cbb", "1606741965326-cb990ae01bb2", "1574920162043-b872873f19c8"],
  "soundcore-q30": ["1583394838336-acd977736f90", "1578319439584-104c94d37305", "1606220588913-b3aacb4d2f46"],
  "jbl-flip-6": ["1608043152269-423dbba4e7e1", "1589003077984-894e133dabab", "1545454675-3531b543be5d"],
  "apple-watch-9": ["1546868871-7041f2a55e12", "1551816230-ef5deaed4a26", "1434493789847-2f02dc6ca35d"],
  "galaxy-watch-6": ["1557438159-51eec7a6c9e8", "1617043786394-f977fa12eddf", "1508685096489-7aacd43bd3b1"],
  "mi-band-8": ["1575311373937-040b8e1fd5b6", "1523275335684-37898b6baf30", "1617043786394-f977fa12eddf"],
};
const img = (slug: string, i = 0) => { const l = PHOTOS[slug] ?? PHOTOS.mobile; return U(l[i % l.length]); };
const now = () => new Date().toISOString();
const daysAgo = (d: number) => new Date(Date.now() - d * 864e5).toISOString();

type R = { status: number; body: any };
const ok = (data: any, extra: any = {}, message = "عملیات موفق"): R => ({ status: 200, body: { success: true, message, data, ...extra } });
const fail = (status: number, message: string): R => ({ status, body: { success: false, message } });

function buildDb() {
  const cats: any[] = [];
  const addCat = (title: string, slug: string, parent: string | null, order: number, description = "") => {
    const c = {
      _id: oid("c1", cats.length + 1), title, slug, parent, order, isActive: true,
      description: description || `جدیدترین و باکیفیت‌ترین ${title} با ضمانت اصالت کالا`,
      image: img(slug), metaTitle: `خرید ${title}`, metaDescription: `خرید آنلاین ${title} با بهترین قیمت`,
    };
    cats.push(c);
    return c;
  };
  const mobile = addCat("موبایل", "mobile", null, 1);
  const laptop = addCat("لپ‌تاپ", "laptop", null, 2);
  const audio = addCat("صوتی", "audio", null, 3);
  const watch = addCat("ساعت هوشمند", "smartwatch", null, 4);
  const android = addCat("گوشی اندروید", "android", mobile._id, 1);
  const iphone = addCat("آیفون", "iphone", mobile._id, 2);
  const gaming = addCat("لپ‌تاپ گیمینگ", "gaming-laptop", laptop._id, 1);
  const ultra = addCat("اولترابوک", "ultrabook", laptop._id, 2);
  const headphone = addCat("هدفون", "headphone", audio._id, 1);
  const speaker = addCat("اسپیکر", "speaker", audio._id, 2);

  const options: any[] = [];
  const addOpt = (categoryId: string, key: string, title: string, type: string, unit: string | null = null, values: any[] = [], guide = "") =>
    options.push({ _id: oid("a1", options.length + 1), categoryId, key, title, type, unit, values, guide });
  for (const root of [mobile, laptop, audio, watch]) addOpt(root._id, "brand", "برند", "select", null, [], "سازنده محصول");
  addOpt(mobile._id, "ram", "حافظه رم", "number", "گیگابایت");
  addOpt(mobile._id, "storage", "حافظه داخلی", "select", "گیگابایت");
  addOpt(mobile._id, "colors", "رنگ‌ها", "multiselect");
  addOpt(mobile._id, "nfc", "NFC", "boolean");
  addOpt(laptop._id, "ram", "حافظه رم", "number", "گیگابایت");
  addOpt(laptop._id, "cpu", "پردازنده", "select");
  addOpt(laptop._id, "screen", "اندازه صفحه", "number", "اینچ");
  addOpt(gaming._id, "gpu", "کارت گرافیک", "string");
  addOpt(audio._id, "anc", "حذف نویز فعال", "boolean");
  addOpt(audio._id, "battery", "عمر باتری", "number", "ساعت");
  addOpt(watch._id, "gps", "GPS", "boolean");

  const pdefs: [string, string, any, number, number, string[], any][] = [
    ["سامسونگ گلکسی S24 اولترا", "galaxy-s24-ultra", android, 64900000, 12, ["پرچمدار", "۵G"], { brand: "سامسونگ", ram: 12, storage: "256", colors: ["مشکی", "طلایی"], nfc: true }],
    ["شیائومی ردمی نوت ۱۳ پرو", "redmi-note-13-pro", android, 18500000, 30, ["اقتصادی", "۵G"], { brand: "شیائومی", ram: 8, storage: "256", colors: ["آبی", "مشکی"], nfc: true }],
    ["سامسونگ گلکسی A55", "galaxy-a55", android, 21900000, 0, ["میان‌رده"], { brand: "سامسونگ", ram: 8, storage: "128", colors: ["سفید"], nfc: true }],
    ["آیفون ۱۵ پرو مکس", "iphone-15-pro-max", iphone, 92000000, 6, ["پرچمدار", "اپل"], { brand: "اپل", ram: 8, storage: "512", colors: ["تیتانیوم", "مشکی"], nfc: true }],
    ["آیفون ۱۳", "iphone-13", iphone, 41500000, 9, ["اپل"], { brand: "اپل", ram: 4, storage: "128", colors: ["سفید", "قرمز"], nfc: true }],
    ["ایسوس ROG Strix G16", "rog-strix-g16", gaming, 89000000, 4, ["گیمینگ"], { brand: "ایسوس", ram: 16, cpu: "Core i9", screen: 16, gpu: "RTX 4070" }],
    ["لنوو لیجن ۵ پرو", "legion-5-pro", gaming, 74000000, 7, ["گیمینگ"], { brand: "لنوو", ram: 32, cpu: "Ryzen 7", screen: 16, gpu: "RTX 4060" }],
    ["مک‌بوک ایر M3", "macbook-air-m3", ultra, 68000000, 10, ["اپل", "سبک"], { brand: "اپل", ram: 8, cpu: "Apple M3", screen: 13.6 }],
    ["ایسوس ذن‌بوک ۱۴ OLED", "zenbook-14-oled", ultra, 52000000, 0, ["سبک"], { brand: "ایسوس", ram: 16, cpu: "Core i7", screen: 14 }],
    ["سونی WH-1000XM5", "sony-wh1000xm5", headphone, 17900000, 15, ["حذف نویز"], { brand: "سونی", anc: true, battery: 30 }],
    ["ایرپادز پرو ۲", "airpods-pro-2", headphone, 12400000, 20, ["اپل", "حذف نویز"], { brand: "اپل", anc: true, battery: 6 }],
    ["انکر ساندکور Q30", "soundcore-q30", headphone, 3900000, 40, ["اقتصادی"], { brand: "انکر", anc: true, battery: 40 }],
    ["جی‌بی‌ال فلیپ ۶", "jbl-flip-6", speaker, 6200000, 18, ["ضدآب"], { brand: "جی‌بی‌ال", anc: false, battery: 12 }],
    ["اپل واچ سری ۹", "apple-watch-9", watch, 24500000, 8, ["اپل"], { brand: "اپل", gps: true }],
    ["سامسونگ گلکسی واچ ۶", "galaxy-watch-6", watch, 13800000, 11, ["سلامت"], { brand: "سامسونگ", gps: true }],
    ["شیائومی می بند ۸", "mi-band-8", watch, 2400000, 60, ["اقتصادی", "سلامت"], { brand: "شیائومی", gps: false }],
  ];
  const products = pdefs.map(([title, slug, cat, price, stock, tags, opts], i) => ({
    _id: oid("b1", i + 1), title, slug, price, stock, tags, options: opts,
    description: `${title} یکی از محبوب‌ترین محصولات دسته ${cat.title} است که با طراحی چشم‌نواز، کیفیت ساخت بالا و ضمانت ۱۸ ماهه عرضه می‌شود. ارسال سریع به سراسر کشور.`,
    images: [img(slug, 0), img(slug, 1), img(slug, 2)],
    categoryId: { _id: cat._id, title: cat.title, slug: cat.slug },
    soldCount: (i * 37) % 200 + 5, viewCount: (i * 131) % 900 + 50, isActive: true,
    createdAt: daysAgo(i * 6 + 1),
  }));

  const names = [["مریم", "احمدی"], ["علی", "رضایی"], ["سارا", "کریمی"], ["حسین", "محمدی"], ["نگار", "صالحی"]];
  const comments = [
    "کیفیت ساخت فوق‌العاده است و ارزش خرید دارد. بسته‌بندی هم عالی بود.",
    "بعد از یک ماه استفاده کاملا راضی هستم، فقط باتری می‌توانست بهتر باشد.",
    "ارسال خیلی سریع بود و کالا دقیقا مطابق توضیحات سایت بود.",
    "نسبت به قیمت انتظار بیشتری داشتم ولی در کل بد نیست.",
    "بهترین خرید امسالم بود، به همه پیشنهاد می‌کنم.",
  ];
  const reviews: any[] = [];
  products.forEach((p, pi) => {
    for (let k = 0; k < 3 + (pi % 3); k++) {
      const [firstName, lastName] = names[(pi + k) % 5];
      reviews.push({
        _id: oid("d1", reviews.length + 1), productId: p._id, userId: { _id: oid("e1", 100 + k), firstName, lastName },
        rating: [5, 4, 5, 3, 4, 2][(pi + k) % 6], comment: comments[(pi + k) % 5], status: "approved",
        isVerifiedPurchase: (pi + k) % 2 === 0, createdAt: daysAgo(k * 4 + pi),
      });
    }
  });

  for (const p of products as any[]) {
    const rs = reviews.filter((r) => r.productId === p._id);
    p.reviewCount = rs.length;
    p.rating = rs.length ? Math.round((rs.reduce((a, r) => a + r.rating, 0) / rs.length) * 10) / 10 : 0;
  }

  return {
    cats, options, products, reviews,
    users: [] as any[],
    otps: {} as Record<string, { otp: string; exp: number; sent: number; tries: number }>,
    carts: {} as Record<string, { items: { productId: string; quantity: number }[]; discount: string | null }>,
    discounts: [
      { code: "OFF10", type: "percentage", value: 10, maxUses: 100, used: 0 },
      { code: "WELCOME", type: "fixed", value: 1000000, maxUses: 100, used: 0 },
    ],
    interactions: [] as any[],
    orders: [] as any[],
    payments: [] as any[],
    tickets: [] as any[],
    seq: { order: 1000, payment: 5000, ticket: 300, msg: 1, user: 1 },
    lastRefresh: {} as Record<string, number>,
  };
}

type Db = ReturnType<typeof buildDb>;
let db: Db | null = null;
const KEY = "demo-db-v2";
function getDb(): Db {
  if (db) return db;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) db = JSON.parse(raw);
  } catch { /* ignore */ }
  if (!db) db = buildDb();
  return db!;
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore */ } };

/* ---------------- helpers ---------------- */
function paginate<T>(arr: T[], q: any) {
  const limit = Math.min(100, Number(q.limit) || 10);
  const currentPage = Math.max(1, Number(q.page) || 1);
  const totalItems = arr.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  return {
    data: arr.slice((currentPage - 1) * limit, currentPage * limit),
    pagination: { totalItems, totalPages, currentPage, limit, hasNextPage: currentPage < totalPages, hasPrevPage: currentPage > 1 },
  };
}
const descendants = (d: Db, id: string): string[] => [id, ...d.cats.filter((c) => c.parent === id).flatMap((c) => descendants(d, c._id))];
const ancestors = (d: Db, id: string): string[] => {
  const c = d.cats.find((x) => x._id === id);
  return c ? [id, ...(c.parent ? ancestors(d, c.parent) : [])] : [];
};
const sortBy = (arr: any[], sort: string | undefined, amountKey = "finalAmount") => {
  const a = [...arr];
  const t = (x: any) => new Date(x.createdAt).getTime();
  switch (sort) {
    case "oldest": return a.sort((x, y) => t(x) - t(y));
    case "amount_desc": return a.sort((x, y) => y[amountKey] - x[amountKey]);
    case "amount_asc": return a.sort((x, y) => x[amountKey] - y[amountKey]);
    default: return a.sort((x, y) => t(y) - t(x));
  }
};
const inRange = (x: any, q: any, key: string) =>
  (!q.minAmount || x[key] >= Number(q.minAmount)) && (!q.maxAmount || x[key] <= Number(q.maxAmount)) &&
  (!q.createdFrom || x.createdAt >= q.createdFrom) && (!q.createdTo || x.createdAt <= q.createdTo + "T23:59:59");
const publicUser = (u: any) => { const { password, ...rest } = u; return { ...rest, hasPassword: !!password }; };

function cartView(d: Db, uid: string) {
  const c = d.carts[uid] || { items: [], discount: null };
  const items = c.items.map((it) => {
    const p = d.products.find((x) => x._id === it.productId)!;
    return { productId: p._id, title: p.title, slug: p.slug, price: p.price, quantity: it.quantity, image: p.images[0] ?? null, stock: p.stock, itemTotal: p.price * it.quantity };
  });
  const totalAmount = items.reduce((s, i) => s + i.itemTotal, 0);
  let discount: any = null;
  let discountAmount = 0;
  const dc = c.discount && d.discounts.find((x) => x.code === c.discount);
  if (dc && totalAmount > 0) {
    discountAmount = dc.type === "percentage" ? Math.round((totalAmount * dc.value) / 100) : Math.min(dc.value, totalAmount);
    discount = { code: dc.code, type: dc.type, value: dc.value, discountAmount };
  }
  return { items, discount, totalAmount, discountAmount, finalAmount: Math.max(0, totalAmount - discountAmount) };
}

function filterProducts(d: Db, q: any) {
  let list = d.products.filter((p) => p.isActive);
  if (q.category) { const ids = descendants(d, q.category); list = list.filter((p) => ids.includes(p.categoryId._id)); }
  if (q.search) list = list.filter((p) => p.title.includes(q.search) || p.tags.some((t: string) => t.includes(q.search)));
  if (q.minPrice) list = list.filter((p) => p.price >= Number(q.minPrice));
  if (q.maxPrice) list = list.filter((p) => p.price <= Number(q.maxPrice));
  if (q.inStock === "true") list = list.filter((p) => p.stock > 0);
  if (q.tags) { const tags = q.tags.split(",").slice(0, 10); list = list.filter((p) => tags.some((t) => p.tags.includes(t))); }
  for (const [k, v] of Object.entries(q)) {
    const m = k.match(/^options\[([^\]]+)\](?:\[(min|max)\])?$/);
    if (!m) continue;
    const [, key, bound] = m;
    list = list.filter((p) => {
      const pv = (p.options as any)[key];
      if (pv === undefined) return false;
      if (bound === "min") return Number(pv) >= Number(v);
      if (bound === "max") return Number(pv) <= Number(v);
      const vals = v.split(",");
      const arr = Array.isArray(pv) ? pv.map(String) : [String(pv)];
      return vals.some((x) => arr.includes(x));
    });
  }
  return list;
}

/* ---------------- router ---------------- */
export function mockHandle(method: string, path: string, q: any, body: any, token: string | null): R {
  const d = getDb();
  const user = token?.startsWith("demo-") ? d.users.find((u) => u.token === token) : undefined;
  const M = (m: string, re: RegExp) => (method === m ? path.match(re) : null);
  const need = () => (!user ? fail(401, "لطفا ابتدا وارد حساب کاربری شوید") : null);
  let m: RegExpMatchArray | null;
  const b = body || {};

  /* ---- auth ---- */
  if ((m = M("POST", /^\/api\/auth\/(send-otp|forgot-password)$/))) {
    const ph = b.phoneNumber;
    if (!/^09\d{9}$/.test(ph || "")) return fail(400, "فرمت شماره موبایل نامعتبر است.");
    const prev = d.otps[ph];
    if (prev && Date.now() - prev.sent < 60000) return fail(429, `لطفا ${Math.ceil((60000 - (Date.now() - prev.sent)) / 1000)} ثانیه دیگر تلاش کنید`);
    const otp = String(10000 + Math.floor(Math.random() * 89999));
    d.otps[ph] = { otp, exp: Date.now() + 120000, sent: Date.now(), tries: 0 };
    save();
    return ok({ expiresInSeconds: 120, otp }, {}, "کد تایید ارسال شد");
  }
  const checkOtp = (ph: string, otp: string): R | null => {
    const o = d.otps[ph];
    if (!o || o.exp < Date.now()) return fail(400, "کد تایید منقضی شده است. لطفا کد جدید دریافت کنید.");
    if (o.otp !== otp) {
      o.tries++;
      if (o.tries >= 5) { delete d.otps[ph]; save(); return fail(429, "تعداد تلاش‌های ناموفق زیاد است. لطفا کد جدید دریافت کنید."); }
      save();
      return fail(400, "کد تایید اشتباه است.");
    }
    delete d.otps[ph];
    return null;
  };
  const newUser = (ph: string, extra: any = {}) => {
    const u = { _id: oid("e1", d.seq.user++), phoneNumber: ph, role: "user", isActive: true, createdAt: now(), lastLogin: now(), token: "", firstName: "", lastName: "", ...extra };
    d.users.push(u);
    return u;
  };
  const issue = (u: any) => { u.token = "demo-" + u._id + "-" + Date.now(); u.lastLogin = now(); save(); return u.token; };
  if (M("POST", /^\/api\/auth\/verify-otp$/)) {
    const e = checkOtp(b.phoneNumber, b.otp); if (e) return e;
    let u = d.users.find((x) => x.phoneNumber === b.phoneNumber);
    const isNewUser = !u;
    if (!u) u = newUser(b.phoneNumber);
    const t = issue(u);
    return { status: isNewUser ? 201 : 200, body: { success: true, message: "ورود موفق", data: { token: t, user: publicUser(u), isNewUser } } };
  }
  if (M("POST", /^\/api\/auth\/register$/)) {
    if (!b.password || b.password.length < 6) return fail(400, "رمز عبور باید حداقل ۶ کاراکتر باشد.");
    if (d.users.some((x) => x.phoneNumber === b.phoneNumber)) return fail(409, "این شماره موبایل قبلا ثبت شده است.");
    if (b.email && d.users.some((x) => x.email === b.email)) return fail(409, "این ایمیل قبلا ثبت شده است.");
    const e = checkOtp(b.phoneNumber, b.otp); if (e) return e;
    const u = newUser(b.phoneNumber, { password: b.password, firstName: b.firstName || "", lastName: b.lastName || "", email: b.email });
    const t = issue(u);
    return { status: 201, body: { success: true, message: "ثبت‌نام موفق", data: { token: t, user: publicUser(u) } } };
  }
  if (M("POST", /^\/api\/auth\/login$/)) {
    const u = d.users.find((x) => x.phoneNumber === b.identifier || x.email === b.identifier);
    if (!u || !u.password || u.password !== b.password) return fail(401, "نام کاربری یا رمز عبور اشتباه است");
    if (!u.isActive) return fail(403, "حساب کاربری شما مسدود شده است");
    return ok({ token: issue(u), user: publicUser(u) }, {}, "ورود موفق");
  }
  if (M("POST", /^\/api\/auth\/reset-password$/)) {
    const u = d.users.find((x) => x.phoneNumber === b.phoneNumber);
    if (!u) return fail(404, "کاربری با این شماره یافت نشد");
    const e = checkOtp(b.phoneNumber, b.otp); if (e) return e;
    u.password = b.newPassword; u.token = ""; save();
    return ok(null, {}, "رمز عبور با موفقیت تغییر کرد");
  }
  if (M("GET", /^\/api\/auth\/me$/)) return user ? ok(publicUser(user)) : fail(401, "احراز هویت نشده");
  if (M("POST", /^\/api\/auth\/logout$/)) { if (user) { user.token = ""; save(); } return ok(null, {}, "خروج موفق"); }

  /* ---- categories ---- */
  if (M("GET", /^\/api\/categories$/)) {
    let list = d.cats.filter((c) => c.isActive);
    if (q.parent === "root") list = list.filter((c) => !c.parent);
    return ok([...list].sort((a, b) => a.order - b.order));
  }
  if ((m = M("GET", /^\/api\/categories\/slug\/([^/]+)$/))) {
    const c = d.cats.find((x) => x.slug === decodeURIComponent(m![1]));
    return c ? ok(c) : fail(404, "دسته‌بندی یافت نشد");
  }
  if ((m = M("GET", /^\/api\/categories\/([^/]+)\/children$/))) return ok(d.cats.filter((c) => c.parent === m![1]).sort((a, b) => a.order - b.order));
  if ((m = M("GET", /^\/api\/categories\/([^/]+)$/))) { const c = d.cats.find((x) => x._id === m![1]); return c ? ok(c) : fail(404, "دسته‌بندی یافت نشد"); }

  /* ---- options ---- */
  if ((m = M("GET", /^\/api\/options\/category\/([^/]+)$/))) {
    const anc = ancestors(d, m[1]);
    return ok(d.options.filter((o) => anc.includes(o.categoryId)).map((o) => ({ ...o, inherited: o.categoryId !== m![1] })));
  }

  /* ---- products ---- */
  if (M("GET", /^\/api\/products\/filters$/)) {
    const base = filterProducts(d, q.category ? { category: q.category } : {});
    const prices = base.map((p) => p.price);
    const anc = q.category ? ancestors(d, q.category) : [];
    const opts = q.category
      ? d.options.filter((o) => anc.includes(o.categoryId)).map((o) => {
          const vals = base.map((p) => (p.options as any)[o.key]).filter((v) => v !== undefined);
          const common = { key: o.key, title: o.title, type: o.type, unit: o.unit, inherited: o.categoryId !== q.category };
          if (o.type === "number") return { ...common, min: vals.length ? Math.min(...vals) : null, max: vals.length ? Math.max(...vals) : null };
          const counts = new Map<string, { value: any; count: number }>();
          vals.flatMap((v) => (Array.isArray(v) ? v : [v])).forEach((v) => {
            const k = String(v); const e = counts.get(k) || { value: v, count: 0 }; e.count++; counts.set(k, e);
          });
          return { ...common, values: [...counts.values()] };
        })
      : [];
    return ok({ price: { min: prices.length ? Math.min(...prices) : null, max: prices.length ? Math.max(...prices) : null }, totalProducts: base.length, inStockCount: base.filter((p) => p.stock > 0).length, options: opts });
  }
  if (M("GET", /^\/api\/products$/)) {
    let list = filterProducts(d, q);
    const t = (x: any) => new Date(x.createdAt).getTime();
    const s = q.sort || "newest";
    list = [...list].sort((a, b) =>
      s === "oldest" ? t(a) - t(b) : s === "price_asc" ? a.price - b.price : s === "price_desc" ? b.price - a.price
        : s === "bestselling" ? b.soldCount - a.soldCount : s === "popular" ? b.viewCount - a.viewCount : t(b) - t(a));
    const { data, pagination } = paginate(list, { ...q, limit: q.limit || "12" });
    return ok(data, { pagination: { total: pagination.totalItems, page: pagination.currentPage, totalPages: pagination.totalPages } });
  }
  if ((m = M("GET", /^\/api\/products\/slug\/([^/]+)$/))) {
    const p = d.products.find((x) => x.slug === decodeURIComponent(m![1]));
    if (!p) return fail(404, "محصول یافت نشد");
    p.viewCount++; return ok(p);
  }
  if ((m = M("GET", /^\/api\/products\/([0-9a-f]{24})$/))) { const p = d.products.find((x) => x._id === m![1]); return p ? ok(p) : fail(404, "محصول یافت نشد"); }

  /* ---- interactions & recommendations ---- */
  if (M("GET", /^\/api\/interactions\/top-products$/)) {
    const w: Record<string, number> = { view: 1, click: 2, add_to_cart: 3, wishlist: 4, purchase: 5 };
    const list = d.products.map((p) => {
      const its = d.interactions.filter((i) => i.productId === p._id);
      const interactionCount = its.length + Math.round(p.viewCount / 10);
      return { productId: p._id, score: its.reduce((s, i) => s + w[i.action], 0) + p.soldCount, interactionCount, details: p };
    }).sort((a, b) => b.score - a.score).slice(0, Number(q.limit) || 10);
    return ok(list);
  }
  if (M("POST", /^\/api\/interactions$/)) {
    const e = need(); if (e) return e;
    // wishlist is a state: adding a product that is already in the wishlist returns the existing record
    const already = b.action === "wishlist" && d.interactions.find((i) => i.userId === user._id && i.productId === b.productId && i.action === "wishlist");
    if (already) return { status: 201, body: { success: true, message: "به علاقه‌مندی‌ها اضافه شد", data: already } };
    const recent = d.interactions.find((i) => i.userId === user._id && i.productId === b.productId && i.action === b.action && ["view", "click"].includes(b.action) && Date.now() - new Date(i.createdAt).getTime() < 600000);
    if (recent) { if (b.timeSpent) recent.timeSpent = b.timeSpent; save(); return ok(recent, {}, "تعامل به‌روزرسانی شد"); }
    const it = { _id: oid("f1", d.interactions.length + 1), userId: user._id, productId: b.productId, action: b.action, timeSpent: b.timeSpent || 0, sessionId: b.sessionId, metadata: { deviceType: typeof window !== "undefined" && window.innerWidth < 768 ? "mobile" : "desktop" }, createdAt: now() };
    d.interactions.push(it); save();
    return { status: 201, body: { success: true, message: b.action === "wishlist" ? "به علاقه‌مندی‌ها اضافه شد" : "ثبت شد", data: it } };
  }
  if (M("GET", /^\/api\/interactions\/wishlist$/)) {
    const e = need(); if (e) return e;
    const seen = new Set<string>();
    const list = d.interactions.filter((i) => i.userId === user._id && i.action === "wishlist").sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((i) => (seen.has(i.productId) ? false : (seen.add(i.productId), true)))
      .map((i) => { const p = d.products.find((x) => x._id === i.productId); return p ? { ...i, productId: { _id: p._id, title: p.title, slug: p.slug, price: p.price, images: p.images, stock: p.stock } } : null; })
      .filter(Boolean);
    return ok(list);
  }
  if ((m = M("DELETE", /^\/api\/interactions\/wishlist\/([0-9a-f]{24})$/))) {
    const e = need(); if (e) return e;
    const before = d.interactions.length;
    d.interactions = d.interactions.filter((i) => !(i.userId === user._id && i.productId === m![1] && i.action === "wishlist"));
    save();
    return ok({ removed: before - d.interactions.length }, {}, "از علاقه‌مندی‌ها حذف شد");
  }
  if (M("GET", /^\/api\/interactions\/me$/)) {
    const e = need(); if (e) return e;
    const list = d.interactions.filter((i) => i.userId === user._id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, Number(q.limit) || 50)
      .map((i) => { const p = d.products.find((x) => x._id === i.productId)!; return { ...i, productId: { _id: p._id, title: p.title, slug: p.slug, price: p.price, images: p.images } }; });
    return ok(list);
  }
  if (M("GET", /^\/api\/recommendations\/my-recommendations$/)) {
    const e = need(); if (e) return e;
    const mine = d.interactions.filter((i) => i.userId === user._id);
    const isColdStart = mine.length < 3;
    let list = d.products.filter((p) => p.stock > 0);
    if (isColdStart) list = [...list].sort((a, b) => b.soldCount - a.soldCount);
    else {
      const catScore: Record<string, number> = {};
      mine.forEach((i) => { const p = d.products.find((x) => x._id === i.productId); if (p) catScore[p.categoryId._id] = (catScore[p.categoryId._id] || 0) + 1; });
      list = [...list].sort((a, b) => (catScore[b.categoryId._id] || 0) - (catScore[a.categoryId._id] || 0) || b.soldCount - a.soldCount);
    }
    list = list.slice(0, 10);
    return ok(list, { meta: { count: list.length, isColdStart } }, isColdStart ? "پیشنهادات اولیه بر اساس محصولات پرفروش" : "پیشنهادات هوشمند شما");
  }
  if (M("POST", /^\/api\/recommendations\/refresh$/)) {
    const e = need(); if (e) return e;
    const last = d.lastRefresh[user._id] || 0;
    const left = Math.ceil((60000 - (Date.now() - last)) / 1000);
    if (left > 0) return fail(429, `لطفا ${left} ثانیه دیگر دوباره تلاش کنید`);
    d.lastRefresh[user._id] = Date.now(); save();
    return ok(null, {}, "پیشنهادات بروزرسانی شد");
  }

  /* ---- reviews ---- */
  if ((m = M("GET", /^\/api\/reviews\/product\/([^/]+)\/summary$/))) {
    const rs = d.reviews.filter((r) => r.productId === m![1] && r.status === "approved");
    const distribution: any = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    rs.forEach((r) => distribution[r.rating]++);
    const average = rs.length ? Math.round((rs.reduce((s, r) => s + r.rating, 0) / rs.length) * 10) / 10 : 0;
    return ok({ average, total: rs.length, distribution });
  }
  if ((m = M("GET", /^\/api\/reviews\/product\/([^/]+)$/))) {
    let rs = d.reviews.filter((r) => r.productId === m![1] && r.status === "approved");
    const all = rs;
    if (q.rating) rs = rs.filter((r) => r.rating === Number(q.rating));
    if (q.verified) rs = rs.filter((r) => r.isVerifiedPurchase === (q.verified === "true"));
    const s = q.sort;
    rs = [...rs].sort((a, b) => s === "oldest" ? a.createdAt.localeCompare(b.createdAt) : s === "rating_desc" ? b.rating - a.rating : s === "rating_asc" ? a.rating - b.rating : b.createdAt.localeCompare(a.createdAt));
    const pg = paginate(rs, q);
    return ok(pg.data, { pagination: pg.pagination, meta: { avgRating: all.length ? all.reduce((x, r) => x + r.rating, 0) / all.length : 0, totalReviews: all.length } });
  }
  if (M("POST", /^\/api\/reviews$/)) {
    const e = need(); if (e) return e;
    if (!b.comment || b.comment.trim().length < 2) return fail(400, "متن نظر باید حداقل ۲ کاراکتر باشد.");
    if (d.reviews.some((r) => r.productId === b.productId && r.userId._id === user._id)) return fail(409, "شما قبلا برای این محصول نظر ثبت کرده‌اید");
    const verified = d.orders.some((o) => o.userId === user._id && o.paymentStatus === "success" && o.items.some((i: any) => i.productId === b.productId));
    const r = { _id: oid("d1", d.reviews.length + 1), productId: b.productId, userId: { _id: user._id, firstName: user.firstName, lastName: user.lastName }, rating: b.rating, comment: b.comment, status: "pending", isVerifiedPurchase: verified, createdAt: now() };
    d.reviews.push(r); save();
    return { status: 201, body: { success: true, message: "نظر شما با موفقیت ثبت شد و پس از تایید مدیریت نمایش داده می‌شود", data: r } };
  }
  if (M("GET", /^\/api\/reviews\/my-reviews$/)) {
    const e = need(); if (e) return e;
    let rs = d.reviews.filter((r) => r.userId._id === user._id);
    if (q.status) rs = rs.filter((r) => r.status === q.status);
    rs = [...rs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => { const p = d.products.find((x) => x._id === r.productId)!; return { ...r, productId: { _id: p._id, title: p.title, slug: p.slug, images: p.images } }; });
    const pg = paginate(rs, q);
    return ok(pg.data, { pagination: pg.pagination });
  }
  if ((m = M("DELETE", /^\/api\/reviews\/([^/]+)$/))) {
    const e = need(); if (e) return e;
    d.reviews = d.reviews.filter((r) => !(r._id === m![1] && r.userId._id === user._id)); save();
    return { status: 204, body: null };
  }

  /* ---- cart & discounts ---- */
  if (path.startsWith("/api/cart") || path.startsWith("/api/discounts")) {
    const e = need(); if (e) return e;
    const cart = (d.carts[user._id] ||= { items: [], discount: null });
    if (M("GET", /^\/api\/cart$/)) return ok(cartView(d, user._id));
    if (M("POST", /^\/api\/cart$/)) {
      const p = d.products.find((x) => x._id === b.productId);
      if (!p) return fail(404, "محصول یافت نشد");
      const ex = cart.items.find((i) => i.productId === p._id);
      const qty = (ex?.quantity || 0) + Number(b.quantity || 1);
      if (qty > p.stock) return fail(400, `موجودی کافی نیست. موجودی فعلی: ${p.stock}`);
      if (ex) ex.quantity = qty; else cart.items.push({ productId: p._id, quantity: qty });
      d.interactions.push({ _id: oid("f1", d.interactions.length + 1), userId: user._id, productId: p._id, action: "add_to_cart", timeSpent: 0, metadata: { deviceType: "desktop" }, createdAt: now() });
      save(); return ok(cartView(d, user._id), {}, "به سبد خرید اضافه شد");
    }
    if (M("POST", /^\/api\/cart\/discount$/) || M("POST", /^\/api\/discounts\/validate$/)) {
      const dc = d.discounts.find((x) => x.code === String(b.code || "").toUpperCase());
      if (!dc) return fail(404, "کد تخفیف نامعتبر است");
      if (dc.used >= dc.maxUses) return fail(400, "ظرفیت استفاده از این کد تمام شده است");
      if (path.endsWith("validate")) {
        const v = cartView(d, user._id);
        const amt = dc.type === "percentage" ? Math.round((v.totalAmount * dc.value) / 100) : Math.min(dc.value, v.totalAmount);
        return ok({ discountAmount: amt, finalAmount: v.totalAmount - amt, discount: { code: dc.code, type: dc.type, value: dc.value } }, {}, "کد تخفیف معتبر است");
      }
      cart.discount = dc.code; save();
      return ok(cartView(d, user._id), {}, "کد تخفیف اعمال شد");
    }
    if (M("DELETE", /^\/api\/cart\/discount$/)) { cart.discount = null; save(); return ok(cartView(d, user._id), {}, "کد تخفیف حذف شد"); }
    if ((m = M("PUT", /^\/api\/cart\/([^/]+)$/))) {
      const it = cart.items.find((i) => i.productId === m![1]);
      const p = d.products.find((x) => x._id === m![1]);
      if (!it || !p) return fail(404, "کالا در سبد یافت نشد");
      if (b.quantity > p.stock) return fail(400, `موجودی کافی نیست. موجودی فعلی: ${p.stock}`);
      it.quantity = b.quantity; save(); return ok(cartView(d, user._id));
    }
    if ((m = M("DELETE", /^\/api\/cart\/([^/]+)$/))) { cart.items = cart.items.filter((i) => i.productId !== m![1]); save(); return ok(cartView(d, user._id)); }
    if (M("DELETE", /^\/api\/cart$/)) { delete d.carts[user._id]; save(); return { status: 204, body: null }; }
  }

  /* ---- users ---- */
  if (M("GET", /^\/api\/users\/profile$/)) { const e = need(); if (e) return e; return ok(publicUser(user)); }
  if (M("PATCH", /^\/api\/users\/profile$/)) {
    const e = need(); if (e) return e;
    if ("role" in b || "phoneNumber" in b) return fail(400, "تغییر نقش یا شماره موبایل مجاز نیست");
    if (b.email && d.users.some((x) => x.email === b.email && x._id !== user._id)) return fail(409, "این ایمیل توسط کاربر دیگری استفاده شده است");
    for (const k of ["firstName", "lastName", "email", "address", "avatar"]) if (k in b) { if (b[k] === null || b[k] === "") delete user[k]; else user[k] = b[k]; }
    save(); return ok(publicUser(user), {}, "پروفایل به‌روزرسانی شد");
  }
  if (M("GET", /^\/api\/users\/addresses$/)) {
    const e = need(); if (e) return e;
    return ok(user.addresses || []);
  }
  if (M("PUT", /^\/api\/users\/addresses$/)) {
    const e = need(); if (e) return e;
    const list: any[] = Array.isArray(b.addresses) ? b.addresses : [];
    if (list.length > 10) return fail(400, "حداکثر 10 آدرس می‌توانید ذخیره کنید.");
    if (new Set(list.map((a) => a.id)).size !== list.length) return fail(400, "شناسه‌ی آدرس‌ها باید یکتا باشد");
    if (list.some((a) => !a.address)) return fail(400, "آدرس کامل الزامی است.");
    const keep = Math.max(0, list.findIndex((a) => a.isDefault));
    user.addresses = list.map((a, i) => ({ ...a, isDefault: i === keep }));
    const def = user.addresses[keep];
    if (def && Number.isFinite(def.latitude) && Number.isFinite(def.longitude)) user.location = { type: "Point", coordinates: [def.longitude, def.latitude], province: def.province, city: def.city, address: def.address, postalCode: def.postalCode };
    save(); return ok(publicUser(user), {}, "آدرس‌ها ذخیره شد");
  }
  if (M("PATCH", /^\/api\/users\/location$/)) {
    const e = need(); if (e) return e;
    user.location = { type: "Point", coordinates: [b.longitude, b.latitude], province: b.province, city: b.city, address: b.address, postalCode: b.postalCode };
    save(); return ok(publicUser(user), {}, "موقعیت مکانی ذخیره شد");
  }
  if (M("PATCH", /^\/api\/users\/change-password$/)) {
    const e = need(); if (e) return e;
    if (user.password && user.password !== b.currentPassword) return fail(400, "رمز عبور فعلی اشتباه است");
    if (b.newPassword === b.currentPassword) return fail(400, "رمز عبور جدید باید با رمز فعلی متفاوت باشد");
    user.password = b.newPassword;
    return ok({ token: issue(user) }, {}, "رمز عبور تغییر کرد");
  }

  /* ---- orders & payment ---- */
  const orderOut = (o: any) => ({ ...o, payments: d.payments.filter((p) => p.orderId === o.id) });
  if (M("POST", /^\/api\/orders\/checkout$/)) {
    const e = need(); if (e) return e;
    const v = cartView(d, user._id);
    if (!v.items.length) return fail(400, "سبد خرید شما خالی است");
    if (!user.firstName && !b.firstName) return fail(400, "وارد کردن نام الزامی است.");
    if (!user.lastName && !b.lastName) return fail(400, "وارد کردن نام خانوادگی الزامی است.");
    if (!user.firstName) user.firstName = b.firstName; // account name is only filled when empty (same as the backend)
    if (!user.lastName) user.lastName = b.lastName;
    const loc = user.location || {};
    const own = Boolean(b.address); // like the backend: an address in the body is never mixed with the saved location
    const address = b.address || loc.address || user.address;
    if (!address) return fail(400, "وارد کردن آدرس الزامی است.");
    const shippingCost = b.shippingType === "express" ? 75000 : 35000;
    const id = ++d.seq.order;
    v.items.forEach((i) => { const p = d.products.find((x) => x._id === i.productId)!; p.stock -= i.quantity; });
    const dc = v.discount && d.discounts.find((x) => x.code === v.discount!.code); if (dc) dc.used++;
    const est = new Date(Date.now() + (b.shippingType === "express" ? 2 : 5) * 864e5).toISOString();
    const order = {
      id, userId: user._id, status: "pending", paymentStatus: "pending", shippingType: b.shippingType || "normal", shippingCost, estimatedDelivery: est,
      totalAmount: v.totalAmount, discountCode: v.discount?.code || null, discountAmount: v.discountAmount, finalAmount: v.finalAmount + shippingCost,
      refId: null, paidAt: null, deliveryProvince: own ? b.province : b.province || loc.province, deliveryCity: own ? b.city : b.city || loc.city, deliveryAddress: address,
      deliveryPostalCode: own ? b.postalCode : b.postalCode || loc.postalCode,
      recipientName: [b.firstName || user.firstName, b.lastName || user.lastName].filter(Boolean).join(" ") || null,
      recipientPhone: b.recipientPhone || user.phoneNumber, deliveryNote: b.note || null,
      deliveryLatitude: own ? b.latitude : b.latitude ?? loc.coordinates?.[1], deliveryLongitude: own ? b.longitude : b.longitude ?? loc.coordinates?.[0],
      items: v.items.map((i, k) => ({ id: k + 1, productId: i.productId, title: i.title, quantity: i.quantity, price: i.price })), createdAt: now(),
    };
    const authority = "A" + String(id).padStart(10, "0") + Date.now().toString(36).toUpperCase();
    d.orders.push(order);
    d.payments.push({ id: ++d.seq.payment, orderId: id, userId: user._id, amount: order.finalAmount, gateway: "zarinpal", authority, refId: null, status: "pending", paidAt: null, createdAt: now() });
    save();
    return ok({ orderId: id, finalAmount: order.finalAmount, shippingCost, estimatedDelivery: est, paymentUrl: `https://sandbox.zarinpal.com/pg/StartPay/${authority}` }, {}, "سفارش ثبت شد");
  }
  const release = (o: any) => {
    o.items.forEach((i: any) => { const p = d.products.find((x) => x._id === i.productId); if (p) p.stock += i.quantity; });
    const dc = o.discountCode && d.discounts.find((x) => x.code === o.discountCode); if (dc) dc.used--;
  };
  if (M("GET", /^\/api\/payment\/verify$/)) {
    const pay = d.payments.find((p) => p.authority === q.Authority);
    if (!pay) return fail(400, "تراکنش یافت نشد");
    const o = d.orders.find((x) => x.id === pay.orderId);
    if (pay.status === "success") return ok({ orderId: o.id, refId: pay.refId }, {}, "این تراکنش قبلا تایید شده است");
    if (q.Status !== "OK") {
      pay.status = "failed"; o.paymentStatus = "failed"; o.status = "cancelled"; release(o); save();
      return fail(400, "پرداخت توسط کاربر لغو شد یا ناموفق بود");
    }
    const refId = String(Math.floor(1e9 + Math.random() * 9e9));
    Object.assign(pay, { status: "success", refId, paidAt: now() });
    Object.assign(o, { paymentStatus: "success", status: "processing", refId, paidAt: now() });
    d.interactions.push(...o.items.map((i: any, k: number) => ({ _id: oid("f9", d.interactions.length + k + 1), userId: o.userId, productId: i.productId, action: "purchase", timeSpent: 0, metadata: { deviceType: "desktop" }, createdAt: now() })));
    o.items.forEach((i: any) => { const p = d.products.find((x) => x._id === i.productId); if (p) p.soldCount += i.quantity; });
    delete d.carts[o.userId]; save();
    return ok({ orderId: o.id, refId }, {}, "پرداخت با موفقیت انجام شد");
  }
  if (M("GET", /^\/api\/orders\/my-orders$/)) {
    const e = need(); if (e) return e;
    let os = d.orders.filter((o) => o.userId === user._id && (!q.status || o.status === q.status) && (!q.paymentStatus || o.paymentStatus === q.paymentStatus) && inRange(o, q, "finalAmount"));
    os = sortBy(os, q.sort);
    const pg = paginate(os, q);
    return ok(pg.data.map(orderOut), { pagination: pg.pagination });
  }
  if ((m = M("GET", /^\/api\/orders\/my-orders\/(\d+)$/))) {
    const e = need(); if (e) return e;
    const o = d.orders.find((x) => x.id === Number(m![1]) && x.userId === user._id);
    return o ? ok(orderOut(o)) : fail(404, "سفارش یافت نشد");
  }
  if ((m = M("PATCH", /^\/api\/orders\/my-orders\/(\d+)\/cancel$/))) {
    const e = need(); if (e) return e;
    const o = d.orders.find((x) => x.id === Number(m![1]) && x.userId === user._id);
    if (!o) return fail(404, "سفارش یافت نشد");
    if (o.status !== "pending" || o.paymentStatus !== "pending") return fail(400, "فقط سفارش‌های پرداخت‌نشده قابل لغو هستند");
    o.status = "cancelled"; o.paymentStatus = "failed"; release(o);
    d.payments.filter((p) => p.orderId === o.id && p.status === "pending").forEach((p) => (p.status = "failed"));
    save(); return ok(orderOut(o), {}, "سفارش لغو شد و موجودی آزاد شد");
  }
  if (M("GET", /^\/api\/payment\/my-payments$/)) {
    const e = need(); if (e) return e;
    let ps = d.payments.filter((p) => p.userId === user._id && (!q.status || p.status === q.status) && (!q.gateway || p.gateway === q.gateway) && (!q.orderId || p.orderId === Number(q.orderId)) && inRange(p, q, "amount"));
    ps = sortBy(ps, q.sort, "amount");
    const pg = paginate(ps, q);
    return ok(pg.data.map((p) => { const o = d.orders.find((x) => x.id === p.orderId); return { ...p, Order: o ? { id: o.id, status: o.status, finalAmount: o.finalAmount } : null }; }), { pagination: pg.pagination });
  }

  /* ---- support ---- */
  const prio: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
  if (M("GET", /^\/api\/support$/)) {
    const e = need(); if (e) return e;
    let ts = d.tickets.filter((t) => t.userId === user._id && (!q.status || t.status === q.status) && (!q.priority || t.priority === q.priority) && (!q.category || t.category === q.category) && (!q.orderId || t.orderId === Number(q.orderId)) && (!q.search || t.subject.includes(q.search)) && inRange(t, q, "id"));
    ts = q.sort === "priority" ? [...ts].sort((a, b) => prio[b.priority] - prio[a.priority]) : q.sort === "updated" || !q.sort ? [...ts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : sortBy(ts, q.sort);
    const pg = paginate(ts, q);
    return ok(pg.data.map(({ messages, ...t }) => ({ ...t, messageCount: messages.length })), { pagination: pg.pagination });
  }
  if (M("POST", /^\/api\/support$/)) {
    const e = need(); if (e) return e;
    if (!b.subject || b.subject.length < 3) return fail(400, "موضوع تیکت باید حداقل ۳ کاراکتر باشد.");
    if (!b.text || b.text.length < 5) return fail(400, "متن پیام باید حداقل ۵ کاراکتر باشد.");
    if (b.orderId && !d.orders.some((o) => o.id === Number(b.orderId) && o.userId === user._id)) return fail(404, "سفارش یافت نشد");
    const id = ++d.seq.ticket;
    const t = {
      id, userId: user._id, subject: b.subject, category: b.category || "other", priority: b.priority || "medium", status: "open", orderId: b.orderId ? Number(b.orderId) : null, closedAt: null, createdAt: now(), updatedAt: now(),
      messages: [{ id: d.seq.msg++, senderId: user._id, senderRole: "user", text: b.text, isRead: false, createdAt: now() }],
    };
    d.tickets.push(t);
    // simulated admin auto-reply
    setTimeout(() => {
      const tk = getDb().tickets.find((x) => x.id === id);
      if (tk && tk.status !== "closed") { tk.messages.push({ id: d.seq.msg++, senderId: "admin", senderRole: "admin", text: "سلام، درخواست شما دریافت شد و همکاران ما در حال بررسی آن هستند. 🌟", isRead: false, createdAt: now() }); tk.status = "answered"; tk.updatedAt = now(); save(); }
    }, 4000);
    save(); return { status: 201, body: { success: true, message: "تیکت ثبت شد", data: t } };
  }
  if ((m = M("GET", /^\/api\/support\/(\d+)$/))) {
    const e = need(); if (e) return e;
    const t = d.tickets.find((x) => x.id === Number(m![1]) && x.userId === user._id);
    if (!t) return fail(404, "تیکت یافت نشد");
    const snapshot = JSON.parse(JSON.stringify(t));
    t.messages.forEach((mm: any) => { if (mm.senderRole === "admin") mm.isRead = true; });
    // user messages read by admin after a while (demo)
    t.messages.forEach((mm: any) => { if (mm.senderRole === "user" && Date.now() - new Date(mm.createdAt).getTime() > 3000) mm.isRead = true; });
    save(); return ok(snapshot);
  }
  if ((m = M("POST", /^\/api\/support\/(\d+)\/messages$/))) {
    const e = need(); if (e) return e;
    const t = d.tickets.find((x) => x.id === Number(m![1]) && x.userId === user._id);
    if (!t) return fail(404, "تیکت یافت نشد");
    if (t.status === "closed") return fail(400, "این تیکت بسته شده است");
    const msg = { id: d.seq.msg++, senderId: user._id, senderRole: "user", text: b.text, isRead: false, createdAt: now() };
    t.messages.push(msg); t.status = "pending"; t.updatedAt = now(); save();
    return { status: 201, body: { success: true, message: "پیام ارسال شد", data: msg } };
  }
  if ((m = M("PATCH", /^\/api\/support\/(\d+)\/close$/))) {
    const e = need(); if (e) return e;
    const t = d.tickets.find((x) => x.id === Number(m![1]) && x.userId === user._id);
    if (!t) return fail(404, "تیکت یافت نشد");
    t.status = "closed"; t.closedAt = now(); t.updatedAt = now(); save();
    return ok(t, {}, "تیکت بسته شد");
  }

  return fail(404, `مسیر ${method} ${path} در حالت دمو پشتیبانی نمی‌شود`);
}
