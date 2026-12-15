/**
 * Persian (Jalali / شمسی) calendar helpers. Conversion uses the engine's built-in
 * Persian calendar (Intl, "persian" calendar), so no extra dependency is needed.
 * Dates are handled as UTC midnight Date objects to avoid timezone shifts.
 */

export type JDate = { jy: number; jm: number; jd: number };

export const JALALI_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
/** Weekday headers, Saturday first (the Persian week starts on شنبه). */
export const JALALI_WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

const parts = new Intl.DateTimeFormat("en-u-ca-persian", { timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" });

const DAY = 864e5;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);

/** Gregorian date (UTC midnight) -> Jalali year/month/day. */
export function toJalali(d: Date): JDate {
  const p = parts.formatToParts(d);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return { jy: get("year"), jm: get("month"), jd: get("day") };
}

/** Jalali year/month/day -> Gregorian date (UTC midnight). */
export function jalaliToDate(jy: number, jm: number, jd: number): Date {
  const target = jy * 10000 + jm * 100 + jd;
  // Farvardin 1 is about 21 March; start from an approximate offset and walk to the exact day.
  let g = addDays(new Date(Date.UTC(jy + 621, 2, 21)), (jm - 1) * 31 + jd - 1);
  for (let i = 0; i < 800; i++) {
    const j = toJalali(g);
    const key = j.jy * 10000 + j.jm * 100 + j.jd;
    if (key === target) break;
    g = addDays(g, key < target ? 1 : -1);
  }
  return g;
}

export const daysInJalaliMonth = (jy: number, jm: number) => {
  const start = jalaliToDate(jy, jm, 1);
  const next = jm === 12 ? jalaliToDate(jy + 1, 1, 1) : jalaliToDate(jy, jm + 1, 1);
  return Math.round((next.getTime() - start.getTime()) / DAY);
};

/** "YYYY-MM-DD" (the format the API uses) -> UTC Date. */
export const isoToDate = (iso: string) => {
  const [y = NaN, m = NaN, d = NaN] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
export const dateToIso = (d: Date) => d.toISOString().slice(0, 10);

/** Today in the user's local calendar, as a UTC-midnight Date. */
export const todayUtc = () => {
  const n = new Date();
  return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()));
};

/** Index of the weekday, Saturday = 0 … Friday = 6. */
export const jalaliWeekIndex = (d: Date) => (d.getUTCDay() + 1) % 7;

const toFa = (s: string) => s.replace(/\d/g, (c) => "۰۱۲۳۴۵۶۷۸۹"[Number(c)] ?? c);
const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" -> "۱۴۰۵/۰۸/۲۸" */
export function formatJalaliIso(iso: string) {
  const j = toJalali(isoToDate(iso));
  return toFa(`${j.jy}/${pad(j.jm)}/${pad(j.jd)}`);
}
