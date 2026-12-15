/**
 * یکسان‌سازی متن فارسی برای جستجو. هم هنگام ایندکس و هم هنگام جستجو استفاده می‌شود.
 * ي/ك عربی، آ/أ/إ، نیم‌فاصله، اعراب، کشیده، ارقام فارسی/عربی و علائم نگارشی.
 */
const CHAR_MAP = {
  "ي": "ی", "ى": "ی", "ئ": "ئ", "ك": "ک", "ة": "ه", "ۀ": "ه",
  "أ": "ا", "إ": "ا", "ٱ": "ا", "آ": "ا",
};

const DIGITS = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

function normalizeFa(input) {
  if (input === null || input === undefined) return "";
  let s = String(input);
  s = s.replace(/[\u200c\u200b]/g, " "); // نیم‌فاصله → فاصله (لپ‌تاپ = لپ تاپ)
  s = s.replace(/[\u200d\u200e\u200f\u202a-\u202e]/g, "");
  s = s.replace(/\u0640/g, ""); // کشیده
  s = s.replace(/[يىئكةۀأإٱآ]/g, (ch) => CHAR_MAP[ch] ?? ch);
  s = s.replace(/[۰-۹٠-٩]/g, (d) => DIGITS[d]);
  s = s.replace(/\p{M}/gu, ""); // اعراب و علائم ترکیبی
  s = s.toLowerCase();
  s = s.replace(/[^\p{L}\p{N}\s]/gu, " ");
  return s.replace(/\s+/g, " ").trim();
}

const tokenize = (input) => {
  const n = normalizeFa(input);
  return n ? n.split(" ") : [];
};

module.exports = { normalizeFa, tokenize };
