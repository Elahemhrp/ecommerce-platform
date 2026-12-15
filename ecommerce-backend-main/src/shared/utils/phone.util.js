const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

const toEnglishDigits = (value) =>
  String(value)
    .replace(/[۰-۹]/g, (d) => PERSIAN_DIGITS.indexOf(d))
    .replace(/[٠-٩]/g, (d) => ARABIC_DIGITS.indexOf(d));

// هر شکل نوشتن شماره (۰۹۱۲…، +98912…، 912…) را به 0912… تبدیل می‌کند
const normalizePhone = (input) => {
  if (input === undefined || input === null) return null;

  let s = toEnglishDigits(input).replace(/[\s\-()]/g, "");

  if (s.startsWith("+98")) s = `0${s.slice(3)}`;
  else if (s.startsWith("0098")) s = `0${s.slice(4)}`;
  else if (/^98\d{10}$/.test(s)) s = `0${s.slice(2)}`;
  else if (/^9\d{9}$/.test(s)) s = `0${s}`;

  return /^09\d{9}$/.test(s) ? s : null;
};

module.exports = { toEnglishDigits, normalizePhone };
