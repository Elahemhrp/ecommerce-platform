export const toEnDigits = (v: string) =>
  String(v ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

export const price = (amount: number | string | null | undefined) =>
  Number(amount ?? 0).toLocaleString("fa-IR") + " تومان";

export const faNum = (n: number | string | null | undefined) => Number(n ?? 0).toLocaleString("fa-IR");

const dtf = () => new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" });
export const jdate = (d?: string | Date | null) => (d ? dtf().format(new Date(d)) : "—");

const dayf = () => new Intl.DateTimeFormat("fa-IR", { dateStyle: "full" });
/** Jalali date without the time, e.g. for estimated delivery. */
export const jday = (d?: string | Date | null) => (d ? dayf().format(new Date(d)) : "—");

/** Strip "", null, undefined and normalize digits. */
export function sanitizeQuery(q: Record<string, unknown> = {}) {
  const out: any = {};
  for (const [k, v] of Object.entries(q)) {
    if (v === "" || v === null || v === undefined) continue;
    const s = toEnDigits(Array.isArray(v) ? v.join(",") : String(v)).trim();
    if (s === "") continue;
    out[k] = s;
  }
  // fix inverted ranges
  const pairs: [string, string][] = [
    ["minPrice", "maxPrice"],
    ["minAmount", "maxAmount"],
  ];
  for (const [a, b] of pairs)
    if (out[a] && out[b] && Number(out[a]) > Number(out[b])) [out[a], out[b]] = [out[b], out[a]];
  if (out.createdFrom && out.createdTo && out.createdFrom > out.createdTo)
    [out.createdFrom, out.createdTo] = [out.createdTo, out.createdFrom];
  return out;
}

export const splitMessages = (msg?: string) =>
  (msg || "خطای ناشناخته").split(" | ").map((m) => m.trim()).filter(Boolean);

export const normalizePhone = (p: string) => {
  let s = toEnDigits(p).replace(/[\s-]/g, "");
  if (s.startsWith("+98")) s = "0" + s.slice(3);
  else if (s.startsWith("0098")) s = "0" + s.slice(4);
  else if (s.startsWith("98") && s.length === 12) s = "0" + s.slice(2);
  return s;
};

export type AnyPagination = {
  total?: number; page?: number; totalPages?: number;
  totalItems?: number; currentPage?: number; limit?: number; hasNextPage?: boolean; hasPrevPage?: boolean;
};
export function normalizePagination(p?: AnyPagination) {
  if (!p) return { page: 1, totalPages: 1, total: 0 };
  const page = p.currentPage ?? p.page ?? 1;
  const totalPages = Math.max(1, p.totalPages ?? 1);
  return { page, totalPages, total: p.totalItems ?? p.total ?? 0 };
}

/* ---- technical spec formatting (Persian digits + Persian units) ---- */
const UNITS: Record<string, string> = {
  gb: "گیگابایت", tb: "ترابایت", mb: "مگابایت", kb: "کیلوبایت", mah: "میلی‌آمپر ساعت", hz: "هرتز", ghz: "گیگاهرتز",
  mhz: "مگاهرتز", mp: "مگاپیکسل", w: "وات", inch: "اینچ", in: "اینچ", '"': "اینچ", h: "ساعت", hr: "ساعت", hours: "ساعت",
  g: "گرم", kg: "کیلوگرم", mm: "میلی‌متر", cm: "سانتی‌متر",
};
/** Translate a Latin unit (GB, mAh, inch…) to Persian; unknown units pass through. */
export const faUnit = (u?: string | null) => {
  if (!u) return "";
  const t = u.trim();
  return UNITS[t.toLowerCase()] ?? t;
};
const fmtNumStr = (s: string) => Number(s).toLocaleString("fa-IR", { maximumFractionDigits: 2 });
/** Format one spec value for the specs table, e.g. (8,"GB") → "۸ گیگابایت", "GB 512" → "۵۱۲ گیگابایت". */
export function specValue(v: unknown, unit?: string | null): string {
  if (typeof v === "boolean") return v ? "دارد" : "ندارد";
  if (Array.isArray(v)) return v.map((x) => specValue(x)).join("، ");
  if (v === null || v === undefined || v === "") return "—";
  const s = toEnDigits(String(v)).trim();
  const u = faUnit(unit);
  const a = s.match(/^(\d+(?:\.\d+)?)\s*([A-Za-z"]+)$/);
  const b = s.match(/^([A-Za-z"]+)\s*(\d+(?:\.\d+)?)$/);
  if (a?.[1] && a[2] && UNITS[a[2].toLowerCase()]) return `${fmtNumStr(a[1])} ${faUnit(a[2])}`;
  if (b?.[1] && b[2] && UNITS[b[1].toLowerCase()]) return `${fmtNumStr(b[2])} ${faUnit(b[1])}`;
  const body = /^-?\d+(\.\d+)?$/.test(s) ? fmtNumStr(s) : /[A-Za-z]/.test(s) ? s : s.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹".charAt(Number(d)));
  return u ? `${body} ${u}` : body;
}

/* ---- Persian digits for identifiers (no thousands separators) ---- */
/** "#1024" → "#۱۰۲۴". Use for order IDs, tracking codes, postal codes and phone numbers. */
export const faDigits = (v: string | number | null | undefined) =>
  String(v ?? "").replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹".charAt(Number(d)));

/** Iranian national ID (کد ملی): 10 digits with the mod-11 check digit. */
export function isValidNationalId(v: string) {
  const s = toEnDigits(v).trim();
  if (!/^\d{10}$/.test(s) || /^(\d)\1{9}$/.test(s)) return false;
  const sum = s.slice(0, 9).split("").reduce((a, d, i) => a + Number(d) * (10 - i), 0);
  const r = sum % 11;
  const check = Number(s[9]);
  return r < 2 ? check === r : check === 11 - r;
}

/** IBAN (شبا): "IR" + 24 digits passing the ISO 13616 mod-97 check. */
export function isValidSheba(v: string) {
  const s = toEnDigits(v).replace(/[\s-]/g, "").toUpperCase();
  if (!/^IR\d{24}$/.test(s)) return false;
  const digits = s.slice(4) + "1827" + s.slice(2, 4); // I=18, R=27
  let rem = 0;
  for (const ch of digits) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

/** 16-digit bank card number passing the Luhn check. */
export function isValidCardNumber(v: string) {
  const s = toEnDigits(v).replace(/[\s-]/g, "");
  if (!/^\d{16}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let d = Number(s[15 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Refund account accepts either a Sheba (IBAN) or a 16-digit card number. */
export const isValidRefundAccount = (v: string) => isValidSheba(v) || isValidCardNumber(v);
