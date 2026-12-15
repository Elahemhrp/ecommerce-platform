// Formatting & normalization helpers shared by every admin module.

const dateTimeFmt = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" });
const dateFmt = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" });

/** Convert Persian (۰-۹) and Arabic (٠-٩) digits to English digits. */
export function toEnDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

export function formatPrice(amount: unknown): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  return Number(amount).toLocaleString("fa-IR") + " تومان";
}

export function formatNumber(n: unknown): string {
  if (n === null || n === undefined || n === "") return "—";
  return Number(n).toLocaleString("fa-IR");
}

export function formatDate(d: unknown): string {
  if (!d) return "—";
  const date = new Date(d as string);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFmt.format(date);
}

export function formatDateOnly(d: unknown): string {
  if (!d) return "—";
  const date = new Date(d as string);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFmt.format(date);
}

export function relativeFa(d: unknown): string {
  if (!d) return "—";
  const diff = Date.now() - new Date(d as string).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "همین الان";
  if (min < 60) return `${formatNumber(min)} دقیقه پیش`;
  const h = Math.round(min / 60);
  if (h < 24) return `${formatNumber(h)} ساعت پیش`;
  const days = Math.round(h / 24);
  if (days < 30) return `${formatNumber(days)} روز پیش`;
  return formatDateOnly(d);
}

export const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;
export const isObjectId = (s: unknown): s is string => typeof s === "string" && OBJECT_ID_RE.test(s);
export const isPositiveInt = (s: string) => /^[1-9]\d*$/.test(toEnDigits(s.trim()));

/** Parse a user-typed numeric string (handles Persian digits & separators). */
export function parseNum(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const clean = toEnDigits(v).replace(/[,٬\s]/g, "").trim();
  if (clean === "") return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

export function fullName(u?: { firstName?: string; lastName?: string } | null): string {
  if (!u) return "—";
  const n = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return n || "بدون نام";
}

export function initials(u?: { firstName?: string; lastName?: string } | null): string {
  if (!u) return "؟";
  return `${u.firstName?.[0] ?? ""}${u.lastName?.[0] ?? ""}` || "؟";
}

/** Get the string id from a populated ref or a raw id. */
export function refId(v: unknown): string {
  if (!v) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object" && v !== null && "_id" in v) return String((v as { _id: string })._id);
  return "";
}

const FA = "۰۱۲۳۴۵۶۷۸۹";
/** Render any value with Persian digits (keeps other characters). Empty → "—". */
export function faDigits(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  return String(v).replace(/[0-9]/g, (d) => FA[Number(d)]);
}

/** Persian digits for editable text without the "—" placeholder (used by number inputs). */
export function toFa(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  return String(v).replace(/[0-9]/g, (d) => FA[Number(d)]);
}

/** Convert any user-typed digits (Persian/Arabic/English) to a plain English-digit string for state & API. */
export function normalizeDigits(v: string): string {
  return toEnDigits(v).replace(/٫/g, ".").replace(/[٬،]/g, "");
}

/** Phone numbers, order ids, codes that should read in Persian digits. */
export const formatPhone = (p: unknown) => faDigits(p);
