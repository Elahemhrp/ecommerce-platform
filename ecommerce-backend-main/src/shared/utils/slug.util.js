const slugify = require("slugify");

class SlugUtil {
  static generate(text) {
    if (!text) return "";
    return slugify(text, {
      replacement: "-",
      remove: /[*+~.()'"!:@،؛؟]/g, // کاراکترهای فارسی اضافه شد
      lower: true,
      strict: false, // strict: true حروف فارسی رو حذف می‌کنه
      locale: "fa",
      trim: true,
    });
  }

  static generateUnique(text, suffix) {
    const base = this.generate(text);
    return suffix ? `${base}-${suffix}` : base;
  }
}

module.exports = SlugUtil;
