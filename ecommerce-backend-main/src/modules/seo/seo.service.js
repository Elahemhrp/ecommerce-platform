const ProductModel = require("../product/product.model");
const CategoryModel = require("../category/category.model");
const env = require("../../config/env");

const FALLBACK_BASE_URL = "https://yourdomain.com";
// حداکثر URL در یک فایل sitemap طبق استاندارد ۵۰٬۰۰۰ است
const MAX_URLS = 45000;

// مسیرهای خصوصی/تراکنشی که نباید ایندکس شوند (باید با مسیرهای واقعی فرانت یکی باشد)
const PRIVATE_PATHS = [
  "/api/",
  "/admin",
  "/cart",
  "/checkout",
  "/dashboard",
  "/login",
  "/register",
  "/forgot-password",
  "/payment",
];

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

// slug فارسی در sitemap باید درصدی‌کدگذاری (RFC 3986) و بعد XML-escape شود
const encodePath = (path) =>
  path
    .split("/")
    .map((seg) => {
      try {
        return encodeURIComponent(decodeURIComponent(seg));
      } catch {
        return encodeURIComponent(seg);
      }
    })
    .join("/");

class SeoService {
  constructor() {
    this.productModel = ProductModel;
    this.categoryModel = CategoryModel;
  }

  // آدرس عمومی سایت: SITE_URL، بعد BASE_URL، بعد پیش‌فرض
  resolveBaseUrl(fallback) {
    return (env.SITE_URL || env.BASE_URL || fallback || FALLBACK_BASE_URL).replace(
      /\/+$/,
      "",
    );
  }

  async generateSitemap(baseUrl = this.resolveBaseUrl()) {
    baseUrl = baseUrl.replace(/\/+$/, "");
    const [products, categories] = await Promise.all([
      this.productModel
        .find({ stock: { $gt: 0 } }) // فقط محصولات موجود
        .select("slug updatedAt images")
        .sort({ updatedAt: -1 })
        .limit(MAX_URLS)
        .lean(),
      this.categoryModel
        .find({ isActive: true })
        .select("slug updatedAt")
        .limit(MAX_URLS)
        .lean(),
    ]);

    const url = (path, { lastmod, changefreq, priority, images = [] }) => {
      let out = "  <url>\n";
      out += `    <loc>${escapeXml(baseUrl + encodePath(path))}</loc>\n`;
      if (lastmod) out += `    <lastmod>${new Date(lastmod).toISOString()}</lastmod>\n`;
      out += `    <changefreq>${changefreq}</changefreq>\n`;
      out += `    <priority>${priority}</priority>\n`;
      for (const img of images) {
        out += `    <image:image><image:loc>${escapeXml(img)}</image:loc></image:image>\n`;
      }
      out += "  </url>\n";
      return out;
    };

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml +=
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n';

    // صفحات ثابت (فقط مسیرهایی که در فرانت واقعا وجود دارند)
    const staticPages = [
      { loc: "/", changefreq: "daily", priority: "1.0" },
      { loc: "/products", changefreq: "daily", priority: "0.9" },
      { loc: "/faq", changefreq: "monthly", priority: "0.6" },
      { loc: "/about", changefreq: "monthly", priority: "0.5" },
      { loc: "/contact", changefreq: "monthly", priority: "0.5" },
      { loc: "/terms", changefreq: "yearly", priority: "0.3" },
    ];
    staticPages.forEach((p) => {
      xml += url(p.loc, p);
    });

    categories.forEach((category) => {
      xml += url(`/category/${category.slug}`, {
        lastmod: category.updatedAt,
        changefreq: "weekly",
        priority: "0.8",
      });
    });

    products.forEach((product) => {
      const images = (product.images || [])
        .filter((i) => /^https?:\/\//i.test(i))
        .slice(0, 3);
      xml += url(`/product/${product.slug}`, {
        lastmod: product.updatedAt,
        changefreq: "daily",
        priority: "0.7",
        images,
      });
    });

    xml += "</urlset>";
    return xml;
  }

  getRobotsTxt(baseUrl = this.resolveBaseUrl()) {
    baseUrl = baseUrl.replace(/\/+$/, "");
    const disallow = PRIVATE_PATHS.map((p) => `Disallow: ${p}`).join("\n");
    return `User-agent: *
Allow: /
${disallow}

Sitemap: ${baseUrl}/sitemap.xml
`;
  }
}

module.exports = new SeoService();
module.exports.PRIVATE_PATHS = PRIVATE_PATHS;
