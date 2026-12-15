const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { normalizeFa, tokenize } = require("../src/modules/search/search.normalize");
const { buildSynonyms, buildSettings, SEARCHABLE } = require("../src/modules/search/search.config");

describe("normalizeFa — یکسان‌سازی متن فارسی", () => {
  it("نیم‌فاصله و فاصله یکسان می‌شوند", () => {
    assert.equal(normalizeFa("لپ‌تاپ"), "لپ تاپ");
    assert.equal(normalizeFa("لپ تاپ"), "لپ تاپ");
  });

  it("ي/ك عربی به ی/ک فارسی تبدیل می‌شوند", () => {
    assert.equal(normalizeFa("كيف مردانه"), "کیف مردانه");
  });

  it("ارقام فارسی و عربی به لاتین تبدیل می‌شوند", () => {
    assert.equal(normalizeFa("گوشی ۲۵۶ گیگابایت"), "گوشی 256 گیگابایت");
    assert.equal(normalizeFa("مدل ٢٥٦"), "مدل 256");
  });

  it("آ و ا یکی می‌شوند و اعراب و کشیده حذف می‌شود", () => {
    assert.equal(normalizeFa("آباژور"), normalizeFa("اباژور"));
    assert.equal(normalizeFa("مَدلـــ"), "مدل");
  });

  it("حروف لاتین کوچک و علائم به فاصله تبدیل می‌شوند", () => {
    assert.equal(normalizeFa("  Nike  Air-Max "), "nike air max");
  });

  it("ورودی خالی یا نامعتبر رشتهٔ خالی می‌دهد", () => {
    assert.equal(normalizeFa(null), "");
    assert.equal(normalizeFa(undefined), "");
    assert.equal(normalizeFa("   "), "");
  });

  it("tokenize کلمه‌ها را جدا می‌کند", () => {
    assert.deepEqual(tokenize("لپ‌تاپ ایسوس"), ["لپ", "تاپ", "ایسوس"]);
    assert.deepEqual(tokenize(""), []);
  });
});

describe("search config — تنظیمات ایندکس", () => {
  it("هم‌معنی‌ها دوطرفه و نرمال‌شده‌اند", () => {
    const syn = buildSynonyms([["گوشی", "موبایل"], ["لپ‌تاپ", "نوت بوک"]]);
    assert.deepEqual(syn["گوشی"], ["موبایل"]);
    assert.deepEqual(syn["موبایل"], ["گوشی"]);
    assert.ok(syn["لپ تاپ"].includes("نوت بوک"));
  });

  it("هیچ کلمه‌ای مترادف خودش نیست", () => {
    for (const [k, list] of Object.entries(buildSynonyms())) assert.ok(!list.includes(k), k);
  });

  it("تنظیمات شامل فیلدهای لازم است", () => {
    const s = buildSettings();
    assert.deepEqual(s.searchableAttributes, SEARCHABLE);
    assert.ok(s.filterableAttributes.includes("categoryIds"));
    assert.ok(s.rankingRules.includes("popularity:desc"));
    assert.ok(s.stopWords.includes("و"));
  });
});
