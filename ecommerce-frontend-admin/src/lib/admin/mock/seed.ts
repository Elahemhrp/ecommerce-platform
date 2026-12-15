// Deterministic, realistic Persian mock data for the portfolio demo mode.
// Built lazily (never at module scope) so the server runtime never runs it at import time.
import type {
  Category,
  CategoryOption,
  Discount,
  Interaction,
  Order,
  OrderItem,
  Payment,
  Product,
  Review,
  Ticket,
  TicketMessage,
  User,
} from "../types";

export interface MockDb {
  users: User[];
  categories: Category[];
  options: CategoryOption[];
  products: Product[];
  orders: Order[];
  orderItems: OrderItem[];
  payments: Payment[];
  discounts: Discount[];
  reviews: Review[];
  tickets: Ticket[];
  messages: TicketMessage[];
  interactions: Interaction[];
  seq: { order: number; item: number; payment: number; ticket: number; message: number };
  currentAdminId: string;
}

function rngFactory(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function slugify(title: string) {
  return title
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .toLowerCase();
}

const FIRST = [
  ["علی", "ali"], ["محمد", "mohammad"], ["رضا", "reza"], ["حسین", "hossein"], ["امیر", "amir"],
  ["مهدی", "mahdi"], ["سارا", "sara"], ["مریم", "maryam"], ["فاطمه", "fatemeh"], ["زهرا", "zahra"],
  ["نگار", "negar"], ["پریسا", "parisa"], ["نیلوفر", "niloofar"], ["کیان", "kian"], ["آرمان", "arman"],
  ["یاسمن", "yasaman"], ["الهام", "elham"], ["بهار", "bahar"], ["سینا", "sina"], ["پویا", "pouya"],
];
const LAST = [
  ["محمدی", "mohammadi"], ["احمدی", "ahmadi"], ["رضایی", "rezaei"], ["حسینی", "hosseini"], ["کریمی", "karimi"],
  ["موسوی", "mousavi"], ["جعفری", "jafari"], ["صادقی", "sadeghi"], ["رحیمی", "rahimi"], ["نوری", "noori"],
  ["کاظمی", "kazemi"], ["شریفی", "sharifi"], ["قاسمی", "ghasemi"], ["مرادی", "moradi"], ["طاهری", "taheri"],
];
const PLACES: Array<{ province: string; city: string; lng: number; lat: number }> = [
  { province: "تهران", city: "تهران", lng: 51.389, lat: 35.6892 },
  { province: "اصفهان", city: "اصفهان", lng: 51.668, lat: 32.6539 },
  { province: "فارس", city: "شیراز", lng: 52.5311, lat: 29.5918 },
  { province: "خراسان رضوی", city: "مشهد", lng: 59.6168, lat: 36.2605 },
  { province: "آذربایجان شرقی", city: "تبریز", lng: 46.2919, lat: 38.08 },
  { province: "گیلان", city: "رشت", lng: 49.5832, lat: 37.2808 },
  { province: "البرز", city: "کرج", lng: 50.9915, lat: 35.84 },
  { province: "خوزستان", city: "اهواز", lng: 48.6706, lat: 31.3183 },
  { province: "کرمان", city: "کرمان", lng: 57.0788, lat: 30.2839 },
  { province: "یزد", city: "یزد", lng: 54.3675, lat: 31.8974 },
];
const STREETS = ["خیابان ولیعصر", "بلوار کشاورز", "خیابان انقلاب", "بلوار چمران", "خیابان آزادی", "خیابان شریعتی", "بلوار فردوسی", "خیابان حافظ"];
const ALLEYS = ["کوچه نسترن", "کوچه یاس", "کوچه بهار", "کوچه لاله", "کوچه مهر", "کوچه ارغوان"];

interface CatDef { k: string; title: string; parent: string | null; order: number; inactive?: boolean; desc?: string }
const CATS: CatDef[] = [
  { k: "digital", title: "کالای دیجیتال", parent: null, order: 1, desc: "انواع گوشی، لپ‌تاپ و گجت‌های هوشمند" },
  { k: "mobile", title: "موبایل", parent: "digital", order: 1 },
  { k: "laptop", title: "لپ‌تاپ", parent: "digital", order: 2 },
  { k: "gaming_laptop", title: "لپ‌تاپ گیمینگ", parent: "laptop", order: 1 },
  { k: "ultrabook", title: "اولترابوک", parent: "laptop", order: 2 },
  { k: "audio", title: "هدفون و هندزفری", parent: "digital", order: 3 },
  { k: "watch", title: "ساعت هوشمند", parent: "digital", order: 4 },
  { k: "fashion", title: "مد و پوشاک", parent: null, order: 2, desc: "پوشاک مردانه، زنانه و اکسسوری" },
  { k: "men", title: "پوشاک مردانه", parent: "fashion", order: 1 },
  { k: "women", title: "پوشاک زنانه", parent: "fashion", order: 2 },
  { k: "shoes", title: "کیف و کفش", parent: "fashion", order: 3 },
  { k: "home", title: "خانه و آشپزخانه", parent: null, order: 3, desc: "لوازم برقی و دکوراسیون منزل" },
  { k: "kitchen", title: "لوازم برقی آشپزخانه", parent: "home", order: 1 },
  { k: "decor", title: "دکوراسیون", parent: "home", order: 2 },
  { k: "books", title: "کتاب و لوازم تحریر", parent: null, order: 4 },
  { k: "novel", title: "رمان", parent: "books", order: 1 },
  { k: "kids_books", title: "کتاب کودک", parent: "books", order: 2 },
  { k: "beauty", title: "زیبایی و سلامت", parent: null, order: 5 },
  { k: "skin", title: "مراقبت پوست", parent: "beauty", order: 1 },
  { k: "perfume", title: "عطر و ادکلن", parent: "beauty", order: 2 },
  { k: "legacy", title: "لوازم جانبی قدیمی", parent: null, order: 6, inactive: true },
  { k: "promo", title: "هدایای تبلیغاتی", parent: "legacy", order: 1, inactive: true },
];

type OptDef = [string, string, string, CategoryOption["type"], Partial<CategoryOption>?];
const OPTS: OptDef[] = [
  ["digital", "brand", "برند", "select", { values: ["سامسونگ", "اپل", "شیائومی", "ایسوس", "لنوو", "سونی", "هواوی"], required: true, isFilterable: true }],
  ["digital", "warranty", "گارانتی", "select", { values: ["۶ ماهه", "۱۸ ماهه", "۲۴ ماهه", "بدون گارانتی"], guide: "مدت گارانتی شرکتی کالا" }],
  ["mobile", "ram", "حافظه رم", "number", { unit: "GB", min: 2, max: 24, required: true, isFilterable: true }],
  ["mobile", "storage", "حافظه داخلی", "select", { values: ["64GB", "128GB", "256GB", "512GB", "1TB"], required: true, isFilterable: true }],
  ["mobile", "colors", "رنگ‌های موجود", "multiselect", { values: ["مشکی", "سفید", "آبی", "طلایی", "بنفش", "سبز"], isFilterable: true }],
  ["mobile", "has_5g", "پشتیبانی از 5G", "boolean", { isFilterable: true }],
  ["laptop", "cpu", "پردازنده", "string", { required: true, guide: "مثلاً Core i7-13700H یا Ryzen 7 7840HS" }],
  ["laptop", "laptop_ram", "حافظه رم", "number", { unit: "GB", min: 4, max: 128, isFilterable: true }],
  ["laptop", "screen_size", "اندازه صفحه", "number", { unit: "اینچ", min: 11, max: 18, isFilterable: true }],
  ["laptop", "gpu", "کارت گرافیک", "string", {}],
  ["audio", "connection", "نوع اتصال", "select", { values: ["بی‌سیم", "با سیم"], required: true, isFilterable: true }],
  ["audio", "anc", "حذف نویز فعال", "boolean", { isFilterable: true }],
  ["audio", "battery_life", "عمر باتری", "number", { unit: "ساعت", min: 0, max: 100 }],
  ["watch", "water_resistant", "ضد آب", "boolean", { isFilterable: true }],
  ["watch", "screen_type", "نوع صفحه", "select", { values: ["AMOLED", "LCD", "OLED"] }],
  ["fashion", "size", "سایز", "multiselect", { values: ["S", "M", "L", "XL", "XXL"], required: true, isFilterable: true }],
  ["fashion", "material", "جنس", "select", { values: ["نخ", "پلی‌استر", "کتان", "چرم", "پشم"], isFilterable: true }],
  ["home", "power", "توان مصرفی", "number", { unit: "وات", min: 0, max: 5000 }],
  ["kitchen", "capacity", "ظرفیت", "number", { unit: "لیتر", min: 0, max: 50 }],
  ["books", "author", "نویسنده", "string", { required: true, isFilterable: true }],
  ["books", "pages", "تعداد صفحات", "number", { unit: "صفحه", min: 1, max: 5000 }],
  ["books", "publisher", "ناشر", "string", {}],
  ["books", "cover", "نوع جلد", "select", { values: ["شومیز", "گالینگور"], isFilterable: true }],
  ["beauty", "volume", "حجم", "number", { unit: "میلی‌لیتر", min: 1, max: 1000 }],
  ["skin", "skin_type", "نوع پوست", "multiselect", { values: ["چرب", "خشک", "مختلط", "حساس", "نرمال"], isFilterable: true }],
  ["perfume", "gender", "مناسب برای", "select", { values: ["مردانه", "زنانه", "یونیسکس"], required: true, isFilterable: true }],
];

type ProdDef = [string, string, number, Record<string, unknown>?, string[]?];
const PRODS: ProdDef[] = [
  ["mobile", "گوشی سامسونگ Galaxy S24 Ultra", 64900000, { brand: "سامسونگ", ram: 12, storage: "256GB", has_5g: true }, ["پرچمدار", "اندروید"]],
  ["mobile", "گوشی اپل iPhone 15 Pro", 78500000, { brand: "اپل", ram: 8, storage: "256GB", has_5g: true }, ["پرچمدار", "iOS"]],
  ["mobile", "گوشی شیائومی Redmi Note 13 Pro", 18400000, { brand: "شیائومی", ram: 8, storage: "256GB" }, ["اقتصادی", "اندروید"]],
  ["mobile", "گوشی سامسونگ Galaxy A55", 21900000, { brand: "سامسونگ", ram: 8, storage: "128GB" }, ["میان‌رده"]],
  ["mobile", "گوشی شیائومی Poco X6 Pro", 19800000, { brand: "شیائومی", ram: 12, storage: "512GB", has_5g: true }, ["گیمینگ"]],
  ["mobile", "گوشی هواوی Nova 12", 23000000, { brand: "هواوی", ram: 8, storage: "256GB" }, ["میان‌رده"]],
  ["gaming_laptop", "لپ‌تاپ ایسوس ROG Strix G16", 92000000, { brand: "ایسوس", cpu: "Core i9-14900HX", gpu: "RTX 4070", laptop_ram: 32, screen_size: 16 }, ["گیمینگ"]],
  ["gaming_laptop", "لپ‌تاپ لنوو Legion 5 Pro", 74000000, { brand: "لنوو", cpu: "Ryzen 7 7745HX", gpu: "RTX 4060", laptop_ram: 16, screen_size: 16 }, ["گیمینگ"]],
  ["gaming_laptop", "لپ‌تاپ ایسوس TUF Gaming F15", 48500000, { brand: "ایسوس", cpu: "Core i7-12700H", gpu: "RTX 3050", laptop_ram: 16, screen_size: 15.6 }, ["گیمینگ", "اقتصادی"]],
  ["ultrabook", "لپ‌تاپ اپل MacBook Air M3", 69000000, { brand: "اپل", cpu: "Apple M3", gpu: "یکپارچه", laptop_ram: 16, screen_size: 13.6 }, ["سبک", "macOS"]],
  ["ultrabook", "لپ‌تاپ لنوو Yoga Slim 7", 52000000, { brand: "لنوو", cpu: "Core Ultra 7 155H", laptop_ram: 16, screen_size: 14 }, ["سبک"]],
  ["ultrabook", "لپ‌تاپ ایسوس Zenbook 14 OLED", 49900000, { brand: "ایسوس", cpu: "Core i7-1360P", laptop_ram: 16, screen_size: 14 }, ["سبک", "OLED"]],
  ["audio", "هدفون سونی WH-1000XM5", 17500000, { brand: "سونی", connection: "بی‌سیم", anc: true, battery_life: 30 }, ["نویزگیر"]],
  ["audio", "هندزفری اپل AirPods Pro 2", 13900000, { brand: "اپل", connection: "بی‌سیم", anc: true, battery_life: 6 }, ["نویزگیر", "iOS"]],
  ["audio", "هندزفری شیائومی Redmi Buds 5", 2150000, { brand: "شیائومی", connection: "بی‌سیم", anc: true, battery_life: 10 }, ["اقتصادی"]],
  ["audio", "هدفون گیمینگ لنوو Legion H300", 3400000, { brand: "لنوو", connection: "با سیم", anc: false }, ["گیمینگ"]],
  ["watch", "ساعت هوشمند سامسونگ Galaxy Watch 6", 12800000, { brand: "سامسونگ", water_resistant: true, screen_type: "AMOLED" }, ["پوشیدنی"]],
  ["watch", "ساعت هوشمند اپل Watch Series 9", 24000000, { brand: "اپل", water_resistant: true, screen_type: "OLED" }, ["پوشیدنی", "iOS"]],
  ["watch", "مچ‌بند هوشمند شیائومی Mi Band 8", 2300000, { brand: "شیائومی", water_resistant: true, screen_type: "AMOLED" }, ["اقتصادی", "پوشیدنی"]],
  ["men", "پیراهن مردانه کتان آستین بلند", 1250000, { material: "کتان" }, ["تابستانه"]],
  ["men", "کاپشن مردانه زمستانی", 3900000, { material: "پلی‌استر" }, ["زمستانه"]],
  ["men", "تی‌شرت مردانه نخی یقه گرد", 480000, { material: "نخ" }, ["تابستانه", "اقتصادی"]],
  ["men", "شلوار جین مردانه اسلیم", 1650000, { material: "نخ" }, []],
  ["women", "مانتو زنانه کتان تابستانی", 2100000, { material: "کتان" }, ["تابستانه"]],
  ["women", "شال زنانه نخی", 390000, { material: "نخ" }, ["اقتصادی"]],
  ["women", "پالتو زنانه پشمی", 5400000, { material: "پشم" }, ["زمستانه"]],
  ["women", "بلوز زنانه حریر", 980000, { material: "پلی‌استر" }, []],
  ["shoes", "کفش ورزشی مردانه رانینگ", 2800000, { material: "پلی‌استر" }, ["ورزشی"]],
  ["shoes", "کیف دوشی زنانه چرم طبیعی", 4200000, { material: "چرم" }, ["چرم"]],
  ["shoes", "کتانی زنانه سفید", 1900000, { material: "چرم" }, ["ورزشی"]],
  ["kitchen", "چای‌ساز فلر TS 2", 6500000, { power: 1800, capacity: 1.7 }, ["برقی"]],
  ["kitchen", "سرخ‌کن بدون روغن فیلیپس", 9800000, { power: 1500, capacity: 4.1 }, ["برقی", "سلامت"]],
  ["kitchen", "قهوه‌ساز دلونگی Dedica", 14500000, { power: 1300, capacity: 1 }, ["برقی", "قهوه"]],
  ["kitchen", "مخلوط‌کن پارس خزر", 3200000, { power: 800, capacity: 1.5 }, ["برقی", "ایرانی"]],
  ["decor", "آباژور ایستاده چوبی", 2700000, { power: 40 }, ["روشنایی"]],
  ["decor", "تابلو نقاشی مینیمال", 1100000, {}, ["هنری"]],
  ["decor", "گلدان سرامیکی دست‌ساز", 650000, {}, ["هنری", "ایرانی"]],
  ["novel", "کتاب صد سال تنهایی", 285000, { author: "گابریل گارسیا مارکز", publisher: "نشر نیلوفر", pages: 432, cover: "شومیز" }, ["ادبیات جهان"]],
  ["novel", "کتاب بوف کور", 120000, { author: "صادق هدایت", publisher: "نشر امیرکبیر", pages: 128, cover: "شومیز" }, ["ادبیات ایران"]],
  ["novel", "کتاب کلیدر", 1450000, { author: "محمود دولت‌آبادی", publisher: "نشر چشمه", pages: 2836, cover: "گالینگور" }, ["ادبیات ایران"]],
  ["novel", "کتاب جنایت و مکافات", 420000, { author: "فئودور داستایفسکی", publisher: "نشر ماهی", pages: 680, cover: "شومیز" }, ["ادبیات جهان"]],
  ["novel", "کتاب سووشون", 210000, { author: "سیمین دانشور", publisher: "نشر خوارزمی", pages: 304, cover: "شومیز" }, ["ادبیات ایران"]],
  ["kids_books", "کتاب شازده کوچولو", 145000, { author: "آنتوان دو سنت‌اگزوپری", publisher: "نشر قدیانی", pages: 112, cover: "گالینگور" }, ["کودک"]],
  ["kids_books", "مجموعه قصه‌های خوب برای بچه‌های خوب", 330000, { author: "مهدی آذریزدی", publisher: "نشر امیرکبیر", pages: 980, cover: "شومیز" }, ["کودک", "ادبیات ایران"]],
  ["skin", "کرم مرطوب‌کننده سراوی", 890000, { volume: 236, skin_type: ["خشک", "نرمال"] }, ["مراقبت"]],
  ["skin", "سرم ویتامین C لافارر", 720000, { volume: 30, skin_type: ["چرب", "مختلط"] }, ["مراقبت", "ایرانی"]],
  ["skin", "ضدآفتاب بی‌رنگ نئودرم", 560000, { volume: 50, skin_type: ["حساس", "نرمال"] }, ["ضدآفتاب"]],
  ["perfume", "ادکلن مردانه دیور ساواج", 9200000, { volume: 100, gender: "مردانه" }, ["لوکس"]],
  ["perfume", "عطر زنانه شنل کوکو", 11500000, { volume: 100, gender: "زنانه" }, ["لوکس"]],
  ["perfume", "عطر یونیسکس جو مالون", 7800000, { volume: 100, gender: "یونیسکس" }, ["لوکس"]],
];

const REVIEW_TEXTS: Array<[number, string]> = [
  [5, "کیفیت ساخت فوق‌العاده است و دقیقاً مطابق توضیحات بود. ارسال هم خیلی سریع انجام شد."],
  [5, "بهترین خریدی بود که امسال داشتم. بسته‌بندی عالی و اصالت کالا تضمین‌شده."],
  [4, "در کل راضی هستم، فقط کمی دیرتر از زمان اعلام‌شده به دستم رسید."],
  [4, "نسبت به قیمت ارزش خرید دارد. پیشنهاد می‌کنم."],
  [3, "معمولی بود، انتظار بیشتری داشتم ولی بد هم نیست."],
  [2, "رنگ محصول با عکس سایت تفاوت داشت. پشتیبانی پیگیری کرد."],
  [1, "متاسفانه کالا آسیب‌دیده به دستم رسید و هنوز پاسخی نگرفته‌ام."],
  [5, "برای هدیه خریدم و خیلی مورد پسند واقع شد. ممنون از فروشگاه."],
  [4, "عملکردش خوبه ولی باتری می‌تونست بهتر باشه."],
  [3, "قیمتش کمی بالاست ولی کیفیت قابل قبولی داره."],
  [1, "لینک تبلیغاتی: خرید ارزان در سایت دیگر!!! (اسپم)"],
  [5, "واقعاً عالیه، دومین باره که از این فروشگاه خرید می‌کنم."],
];

const TICKET_SUBJECTS: Array<[Ticket["category"], string, string]> = [
  ["payment", "پرداخت انجام شد ولی سفارش ثبت نشد", "سلام، مبلغ از حسابم کسر شده ولی وضعیت سفارش هنوز در انتظار پرداخت است. لطفاً بررسی کنید."],
  ["order", "تاخیر در ارسال سفارش", "سفارش من بیش از یک هفته است که در حال پردازش مانده. چه زمانی ارسال می‌شود؟"],
  ["product", "سوال درباره گارانتی محصول", "آیا این محصول گارانتی شرکتی دارد یا فقط ضمانت اصالت کالا؟"],
  ["technical", "مشکل در ورود به حساب کاربری", "کد تایید پیامکی برای من ارسال نمی‌شود."],
  ["order", "درخواست مرجوعی کالا", "سایز لباس مناسب نبود، چطور می‌توانم آن را مرجوع کنم؟"],
  ["payment", "استرداد وجه سفارش لغوشده", "سفارشم لغو شد ولی وجه هنوز به حسابم برنگشته است."],
  ["other", "پیشنهاد همکاری", "ما تولیدکننده لوازم آشپزخانه هستیم و تمایل به همکاری داریم."],
  ["technical", "خطا در صفحه پرداخت", "هنگام انتقال به درگاه با خطای ۵۰۲ مواجه می‌شوم."],
  ["product", "موجود شدن محصول", "لطفاً اطلاع دهید گوشی Galaxy S24 Ultra رنگ بنفش کی موجود می‌شود؟"],
  ["order", "تغییر آدرس تحویل", "آیا امکان تغییر آدرس تحویل سفارش قبل از ارسال وجود دارد؟"],
];
const ADMIN_REPLIES = [
  "سلام، وقت بخیر. درخواست شما بررسی شد و به واحد مربوطه ارجاع داده شد.",
  "با سلام، مشکل برطرف شد. لطفاً مجدداً بررسی بفرمایید.",
  "ضمن عذرخواهی بابت تاخیر، سفارش شما امروز ارسال خواهد شد.",
  "مبلغ ظرف ۷۲ ساعت کاری به حساب شما بازگردانده می‌شود.",
];
const USER_FOLLOWUPS = ["ممنون از پیگیری‌تون.", "هنوز مشکل حل نشده، لطفاً دوباره بررسی کنید.", "کد رهگیری را هم ارسال می‌کنید؟", "عالی، متشکرم."];

const DAY = 86400000;

export function createDb(): MockDb {
  const r = rngFactory(1405);
  const now = Date.now();
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];
  const int = (a: number, b: number) => Math.floor(a + r() * (b - a + 1));
  const ago = (maxDays: number, minDays = 0) => new Date(now - (minDays + r() * (maxDays - minDays)) * DAY).toISOString();
  let oidCounter = 0;
  const oid = (date?: string) => {
    const ts = Math.floor((date ? new Date(date).getTime() : now) / 1000).toString(16).padStart(8, "0");
    oidCounter++;
    let rest = "";
    for (let i = 0; i < 16; i++) rest += Math.floor(r() * 16).toString(16);
    return (ts + rest).slice(0, 24);
  };
  const digits = (n: number) => Array.from({ length: n }, () => int(0, 9)).join("");

  // ---------- Users ----------
  const users: User[] = [];
  const mkUser = (fi: number, li: number, role: User["role"], isActive: boolean, createdAt: string): User => {
    const place = pick(PLACES);
    const [fFa, fEn] = FIRST[fi % FIRST.length];
    const [lFa, lEn] = LAST[li % LAST.length];
    const lng = +(place.lng + (r() - 0.5) * 0.08).toFixed(5);
    const lat = +(place.lat + (r() - 0.5) * 0.08).toFixed(5);
    return {
      _id: oid(createdAt),
      firstName: fFa,
      lastName: lFa,
      email: `${fEn}.${lEn}${int(1, 99)}@gmail.com`,
      phoneNumber: `09${int(10, 39)}${digits(7)}`,
      role,
      isActive,
      avatar: null,
      address: `${place.city}، ${pick(STREETS)}، ${pick(ALLEYS)}، پلاک ${int(1, 120)}، واحد ${int(1, 20)}`,
      postalCode: digits(10),
      location: { type: "Point", coordinates: [lng, lat], city: place.city, province: place.province },
      createdAt,
      lastLogin: r() > 0.1 ? ago(20) : null,
    };
  };
  const admin = mkUser(14, 13, "admin", true, ago(400, 380));
  admin.firstName = "آرش";
  admin.lastName = "رستمی";
  admin.email = "arash.rostami@shop.ir";
  admin.lastLogin = new Date(now - 5 * 60000).toISOString();
  users.push(admin);
  users.push(mkUser(6, 4, "admin", true, ago(300, 250)));
  for (let i = 0; i < 44; i++) users.push(mkUser(i * 7 + 3, i * 3 + 1, "user", r() > 0.12, ago(360)));
  const customers = users.filter((u) => u.role === "user");
  const uref = (u: User) => ({ _id: u._id, firstName: u.firstName, lastName: u.lastName, phoneNumber: u.phoneNumber, email: u.email });

  // ---------- Categories ----------
  const catIds: Record<string, string> = {};
  const categories: Category[] = CATS.map((c) => {
    const createdAt = ago(420, 300);
    const _id = oid(createdAt);
    catIds[c.k] = _id;
    return {
      _id,
      title: c.title,
      slug: slugify(c.title),
      parent: c.parent ? catIds[c.parent] : null,
      description: c.desc ?? `مجموعه کامل محصولات ${c.title} با ضمانت اصالت و ارسال سریع.`,
      image: `https://picsum.photos/seed/cat-${c.k}/320/320`,
      order: c.order,
      isActive: !c.inactive,
      metaTitle: `خرید ${c.title} | فروشگاه`,
      metaDescription: `خرید آنلاین ${c.title} با بهترین قیمت و گارانتی معتبر.`,
      createdAt,
    };
  });

  // ---------- Options ----------
  const options: CategoryOption[] = OPTS.map(([ck, key, title, type, extra], i) => {
    const createdAt = ago(300, 200);
    return {
      _id: oid(createdAt),
      title,
      key,
      type,
      category: catIds[ck],
      unit: extra?.unit,
      min: extra?.min ?? null,
      max: extra?.max ?? null,
      values: extra?.values ?? [],
      guide: extra?.guide ?? "",
      required: extra?.required ?? false,
      isFilterable: extra?.isFilterable ?? false,
      order: i % 5,
      createdAt,
    };
  });

  const ancestors = (catId: string): string[] => {
    const out: string[] = [];
    let cur = categories.find((c) => c._id === catId);
    while (cur) {
      out.push(cur._id);
      const p = cur.parent as string | null;
      cur = p ? categories.find((c) => c._id === p) : undefined;
    }
    return out;
  };

  // ---------- Products ----------
  const STRING_POOL: Record<string, string[]> = {
    cpu: ["Core i7-13700H", "Ryzen 7 7840HS", "Core i5-1335U"],
    gpu: ["RTX 4060", "Intel Iris Xe", "یکپارچه"],
    author: ["نویسنده ناشناس"],
    publisher: ["نشر ققنوس", "نشر مرکز"],
  };
  const products: Product[] = PRODS.map(([ck, title, price, opts, tags], idx) => {
    const createdAt = ago(240, 2);
    const categoryId = catIds[ck];
    const chain = ancestors(categoryId);
    const defs = options.filter((o) => chain.includes(o.category as string));
    const optionValues: Record<string, unknown> = {};
    for (const d of defs) {
      if (opts && d.key in opts) {
        optionValues[d.key] = opts[d.key];
        continue;
      }
      if (!d.required && r() < 0.35) continue;
      if (d.type === "select") optionValues[d.key] = pick(d.values ?? []);
      else if (d.type === "multiselect") optionValues[d.key] = (d.values ?? []).filter(() => r() > 0.5).slice(0, 3).concat((d.values ?? []).slice(0, 1)).filter((v, i, a) => a.indexOf(v) === i);
      else if (d.type === "number") optionValues[d.key] = int(d.min ?? 0, Math.min(d.max ?? 100, (d.min ?? 0) + 50));
      else if (d.type === "boolean") optionValues[d.key] = r() > 0.4;
      else optionValues[d.key] = pick(STRING_POOL[d.key] ?? ["—"]);
    }
    const slug = slugify(title);
    return {
      _id: oid(createdAt),
      title,
      slug,
      previousSlugs: idx % 9 === 0 ? [`${slug}-old`] : [],
      description: `${title} با کیفیت ممتاز، ضمانت اصالت کالا و ارسال سریع به سراسر کشور. مناسب برای استفاده روزمره و هدیه.`,
      price,
      stock: idx % 7 === 3 ? 0 : int(1, 80),
      categoryId,
      images: [`https://picsum.photos/seed/p${idx + 11}/600/600`, `https://picsum.photos/seed/p${idx + 211}/600/600`],
      tags: tags ?? [],
      options: optionValues,
      metaTitle: `خرید ${title}`.slice(0, 60),
      metaDescription: `مشخصات، قیمت و خرید ${title} با گارانتی معتبر.`.slice(0, 160),
      canonicalUrl: `https://shop.example.ir/products/${encodeURIComponent(slug)}`,
      viewCount: int(40, 4800),
      purchaseCount: 0,
      averageRating: 0,
      reviewCount: 0,
      createdAt,
    };
  });

  // ---------- Discounts ----------
  const future = (days: number) => new Date(now + days * DAY).toISOString();
  const past = (days: number) => new Date(now - days * DAY).toISOString();
  const DISC: Array<Partial<Discount> & { code: string }> = [
    { code: "WELCOME10", type: "percentage", value: 10, maxDiscount: 500000, minOrderAmount: 1000000, maxUses: null, usedCount: 142, expiresAt: future(120) },
    { code: "YALDA30", type: "percentage", value: 30, maxDiscount: 2000000, minOrderAmount: 3000000, maxUses: 300, usedCount: 300, expiresAt: future(40) },
    { code: "NOWRUZ1405", type: "percentage", value: 25, maxDiscount: 3000000, minOrderAmount: 5000000, maxUses: 500, usedCount: 87, expiresAt: future(150) },
    { code: "FREESHIP", type: "fixed", value: 120000, minOrderAmount: 800000, maxUses: 1000, usedCount: 431, expiresAt: future(60) },
    { code: "TECH15", type: "percentage", value: 15, maxDiscount: 4000000, minOrderAmount: 20000000, maxUses: 100, usedCount: 34, expiresAt: future(25) },
    { code: "BOOK20", type: "percentage", value: 20, maxDiscount: 300000, minOrderAmount: 200000, maxUses: null, usedCount: 58, expiresAt: future(90) },
    { code: "SUMMER25", type: "percentage", value: 25, maxDiscount: 1500000, minOrderAmount: 2000000, maxUses: 200, usedCount: 200, expiresAt: past(60), isActive: false },
    { code: "BLACKFRIDAY", type: "percentage", value: 40, maxDiscount: 5000000, minOrderAmount: 4000000, maxUses: 1000, usedCount: 812, expiresAt: past(12) },
    { code: "SORRY50K", type: "fixed", value: 500000, minOrderAmount: 0, maxUses: 1, usedCount: 0, expiresAt: future(30) },
    { code: "MEHR-SALE", type: "fixed", value: 250000, minOrderAmount: 1500000, maxUses: 400, usedCount: 122, expiresAt: past(30) },
    { code: "VIP_GOLD", type: "percentage", value: 12, maxDiscount: 10000000, minOrderAmount: 0, maxUses: null, usedCount: 9, expiresAt: future(365) },
    { code: "BEAUTY_10", type: "percentage", value: 10, maxDiscount: 400000, minOrderAmount: 500000, maxUses: 250, usedCount: 61, expiresAt: future(45), isActive: false },
    { code: "OLDCODE-99", type: "fixed", value: 100000, minOrderAmount: 0, maxUses: 50, usedCount: 12, expiresAt: past(200) },
    { code: "FIRSTBUY", type: "fixed", value: 300000, minOrderAmount: 1000000, maxUses: 1, usedCount: 1, expiresAt: future(10) },
    { code: "LAPTOP5M", type: "fixed", value: 5000000, minOrderAmount: 60000000, maxUses: 20, usedCount: 4, expiresAt: future(20) },
    { code: "BIRTHDAY20", type: "percentage", value: 20, maxDiscount: 1000000, minOrderAmount: 0, maxUses: 1, usedCount: 0, expiresAt: future(14) },
    { code: "ESFAND-OFF", type: "percentage", value: 18, maxDiscount: 2500000, minOrderAmount: 2500000, maxUses: 300, usedCount: 19, expiresAt: past(3) },
  ];
  const privateOwners: Record<string, User> = {
    SORRY50K: customers[2],
    VIP_GOLD: customers[0],
    FIRSTBUY: customers[5],
    BIRTHDAY20: customers[8],
  };
  const discounts: Discount[] = DISC.map((d) => {
    const createdAt = ago(220, 30);
    const owner = privateOwners[d.code];
    return {
      _id: oid(createdAt),
      code: d.code,
      type: d.type as Discount["type"],
      value: d.value as number,
      maxDiscount: d.type === "percentage" ? (d.maxDiscount ?? null) : null,
      minOrderAmount: d.minOrderAmount ?? 0,
      maxUses: d.maxUses ?? null,
      usedCount: d.usedCount ?? 0,
      expiresAt: d.expiresAt as string,
      isActive: d.isActive ?? true,
      userId: owner ? uref(owner) : null,
      createdAt,
    };
  });

  // ---------- Orders, items, payments ----------
  const orders: Order[] = [];
  const orderItems: OrderItem[] = [];
  const payments: Payment[] = [];
  let itemSeq = 1;
  let paySeq = 1;
  const STATUS_POOL: Order["status"][] = ["delivered", "delivered", "delivered", "shipped", "shipped", "processing", "processing", "pending", "pending", "cancelled"];
  const GATEWAYS: Payment["gateway"][] = ["zarinpal", "zarinpal", "idpay", "nextpay"];
  const FAIL_MSG = ["تراکنش توسط کاربر لغو شد", "موجودی حساب کافی نیست", "خطا در ارتباط با درگاه پرداخت", "زمان مجاز پرداخت به پایان رسید"];
  for (let i = 0; i < 96; i++) {
    const id = 1000 + i + 1;
    const u = pick(customers);
    const createdAt = ago(75);
    const status = pick(STATUS_POOL);
    const nItems = int(1, 3);
    const items: OrderItem[] = [];
    const used = new Set<number>();
    for (let k = 0; k < nItems; k++) {
      let pi = int(0, products.length - 1);
      while (used.has(pi)) pi = (pi + 1) % products.length;
      used.add(pi);
      const p = products[pi];
      const qty = p.price > 20000000 ? 1 : int(1, 3);
      items.push({ id: itemSeq++, orderId: id, productId: p._id, title: p.title, quantity: qty, price: p.price });
    }
    const totalAmount = items.reduce((s, it) => s + it.price * it.quantity, 0);
    const shippingType: Order["shippingType"] = r() > 0.65 ? "express" : "normal";
    const shippingCost = shippingType === "express" ? 120000 : 50000;
    let discountCode: string | null = null;
    let discountAmount = 0;
    if (r() > 0.68) {
      const d = pick(discounts.filter((x) => !x.userId));
      if (totalAmount >= d.minOrderAmount) {
        discountCode = d.code;
        discountAmount = d.type === "percentage" ? Math.min(Math.round((totalAmount * d.value) / 100), d.maxDiscount ?? Infinity) : d.value;
      }
    }
    const finalAmount = Math.max(0, totalAmount - discountAmount + shippingCost);
    const paid = status === "processing" || status === "shipped" || status === "delivered";
    const paymentStatus: Order["paymentStatus"] = paid ? "success" : status === "cancelled" ? (r() > 0.6 ? "refunded" : "failed") : r() > 0.5 ? "failed" : "pending";
    const paidAt = paid || paymentStatus === "refunded" ? new Date(new Date(createdAt).getTime() + int(2, 30) * 60000).toISOString() : null;
    const gateway = pick(GATEWAYS);
    const authority = `A${digits(35)}`;
    const ref = paid || paymentStatus === "refunded" ? digits(10) : null;
    const place = PLACES.find((p) => p.city === u.location?.city) ?? PLACES[0];
    const order: Order = {
      id,
      userId: u._id,
      totalAmount,
      discountCode,
      discountAmount,
      shippingType,
      shippingCost,
      finalAmount,
      status,
      paymentStatus,
      refId: ref,
      authority,
      recipientName: [u.firstName, u.lastName].filter(Boolean).join(" ") || null,
      recipientPhone: u.phoneNumber,
      deliveryNote: null,
      deliveryProvince: place.province,
      deliveryCity: place.city,
      deliveryAddress: u.address,
      deliveryPostalCode: u.postalCode,
      deliveryLatitude: u.location?.coordinates?.[1] ?? null,
      deliveryLongitude: u.location?.coordinates?.[0] ?? null,
      paidAt,
      createdAt,
    };
    orders.push(order);
    orderItems.push(...items);
    if (paid) for (const it of items) {
      const p = products.find((x) => x._id === it.productId);
      if (p) p.purchaseCount = (p.purchaseCount ?? 0) + it.quantity;
    }
    // Payment attempts
    if (r() > 0.6 || paymentStatus === "failed") {
      payments.push({
        id: paySeq++, orderId: id, userId: u._id, amount: finalAmount, gateway: pick(GATEWAYS), authority: `A${digits(35)}`,
        refId: null, status: "failed", paidAt: null, errorMessage: pick(FAIL_MSG),
        createdAt: new Date(new Date(createdAt).getTime() + 60000).toISOString(),
      });
    }
    if (paymentStatus !== "failed") {
      payments.push({
        id: paySeq++, orderId: id, userId: u._id, amount: finalAmount, gateway, authority, refId: ref,
        status: paymentStatus === "pending" ? "pending" : paymentStatus, paidAt, errorMessage: null,
        createdAt: new Date(new Date(createdAt).getTime() + 90000).toISOString(),
      });
    }
  }

  // ---------- Reviews ----------
  const reviews: Review[] = [];
  for (let i = 0; i < 74; i++) {
    const p = pick(products);
    const u = pick(customers);
    const [rating, comment] = pick(REVIEW_TEXTS);
    const spam = comment.includes("اسپم");
    const status: Review["status"] = spam ? "rejected" : r() > 0.72 ? "pending" : r() > 0.12 ? "approved" : "rejected";
    const verified = orders.some((o) => o.userId === u._id && o.paymentStatus === "success" && orderItems.some((it) => it.orderId === o.id && it.productId === p._id)) || r() > 0.55;
    reviews.push({
      _id: oid(),
      productId: { _id: p._id, title: p.title, slug: p.slug },
      userId: uref(u),
      rating,
      comment,
      isVerifiedPurchase: verified,
      status,
      createdAt: ago(90),
    });
  }
  for (const p of products) {
    const rs = reviews.filter((x) => (x.productId as { _id: string })._id === p._id && x.status === "approved");
    p.reviewCount = rs.length;
    p.averageRating = rs.length ? +(rs.reduce((s, x) => s + x.rating, 0) / rs.length).toFixed(1) : 0;
  }

  // ---------- Tickets ----------
  const tickets: Ticket[] = [];
  const messages: TicketMessage[] = [];
  let msgSeq = 1;
  const T_STATUS: Ticket["status"][] = ["open", "open", "pending", "pending", "answered", "answered", "closed"];
  const PRIORITY: Ticket["priority"][] = ["low", "medium", "medium", "high", "critical"];
  for (let i = 0; i < 26; i++) {
    const id = 500 + i + 1;
    const u = pick(customers);
    const [category, subject, firstMsg] = pick(TICKET_SUBJECTS);
    const status = pick(T_STATUS);
    const createdAt = ago(40, 1);
    const userOrders = orders.filter((o) => o.userId === u._id);
    const linkedOrder = (category === "order" || category === "payment") && userOrders.length ? pick(userOrders).id : null;
    let t = new Date(createdAt).getTime();
    const msgs: TicketMessage[] = [{ id: msgSeq++, ticketId: id, senderId: u._id, senderRole: "user", text: firstMsg, isRead: status !== "open", createdAt: new Date(t).toISOString() }];
    const turns = status === "open" ? 0 : int(1, 3);
    for (let k = 0; k < turns; k++) {
      t += int(1, 20) * 3600000;
      msgs.push({ id: msgSeq++, ticketId: id, senderId: admin._id, senderRole: "admin", text: pick(ADMIN_REPLIES), isRead: true, createdAt: new Date(t).toISOString() });
      if (status === "pending" || (k < turns - 1)) {
        t += int(1, 10) * 3600000;
        msgs.push({ id: msgSeq++, ticketId: id, senderId: u._id, senderRole: "user", text: pick(USER_FOLLOWUPS), isRead: status !== "pending", createdAt: new Date(t).toISOString() });
      }
    }
    const updatedAt = new Date(Math.min(t, now)).toISOString();
    messages.push(...msgs);
    tickets.push({
      id, userId: u._id, subject, category, priority: pick(PRIORITY), status, orderId: linkedOrder,
      closedAt: status === "closed" ? updatedAt : null, createdAt, updatedAt,
    });
  }

  // ---------- Interactions ----------
  const ACTIONS: Array<[Interaction["action"], number]> = [["view", 1], ["view", 1], ["view", 1], ["click", 2], ["click", 2], ["add_to_cart", 3], ["wishlist", 4], ["purchase", 5]];
  const DEVICES: Array<"mobile" | "tablet" | "desktop"> = ["mobile", "mobile", "mobile", "desktop", "desktop", "tablet"];
  const interactions: Interaction[] = [];
  const hot = products.slice(0, 14);
  for (let i = 0; i < 700; i++) {
    const p = r() > 0.4 ? pick(hot) : pick(products);
    const [action, weight] = pick(ACTIONS);
    interactions.push({
      _id: oid(),
      userId: pick(customers.slice(0, 30))._id,
      productId: { _id: p._id, title: p.title, slug: p.slug, price: p.price },
      action,
      weight,
      metadata: { deviceType: pick(DEVICES), timeSpent: action === "view" ? int(5, 420) : int(1, 60) },
      createdAt: ago(45),
    });
  }

  return {
    users,
    categories,
    options,
    products,
    orders,
    orderItems,
    payments,
    discounts,
    reviews,
    tickets,
    messages,
    interactions,
    seq: { order: 1000 + 97, item: itemSeq, payment: paySeq, ticket: 527, message: msgSeq },
    currentAdminId: admin._id,
  };
}

let db: MockDb | null = null;
export function getDb(): MockDb {
  if (!db) db = createDb();
  return db;
}
export function resetDb() {
  db = createDb();
}
