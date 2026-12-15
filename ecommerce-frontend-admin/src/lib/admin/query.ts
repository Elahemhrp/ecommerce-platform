import { toEnDigits, parseNum } from "./format";

export type QueryValue = string | number | boolean | null | undefined | Array<string | number>;
export type QueryParams = Record<string, QueryValue>;

/** Drop "", null, undefined (and empty arrays); convert Persian digits; join arrays with commas. */
export function cleanQuery(params: QueryParams = {}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined) continue;
    if (Array.isArray(v)) {
      if (v.length === 0) continue;
      out[k] = toEnDigits(v.map(String).join(","));
      continue;
    }
    const s = toEnDigits(String(v)).trim();
    if (s === "") continue;
    out[k] = s;
  }
  return out;
}

export function buildQueryString(params: QueryParams = {}): string {
  const clean = cleanQuery(params);
  return Object.entries(clean)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
}

export type RangeCheck =
  | { kind: "date"; from?: string; to?: string; label: string }
  | { kind: "number"; from?: string; to?: string; label: string };

/** Return Persian error messages for inverted ranges (backend rejects them with 400). */
export function validateRanges(checks: RangeCheck[]): string[] {
  const errors: string[] = [];
  for (const c of checks) {
    if (!c.from || !c.to) continue;
    if (c.kind === "date") {
      if (c.from > c.to) errors.push(`بازه «${c.label}»: تاریخ شروع نباید بعد از تاریخ پایان باشد.`);
    } else {
      const a = parseNum(c.from);
      const b = parseNum(c.to);
      if (a !== null && b !== null && a > b)
        errors.push(`بازه «${c.label}»: مقدار حداقل نباید از حداکثر بیشتر باشد.`);
    }
  }
  return errors;
}

/** Remove keys that are equal to "" so a filter object is easy to compare/count. */
export function countActiveFilters(f: Record<string, unknown>, ignore: string[] = []): number {
  return Object.entries(f).filter(
    ([k, v]) => !ignore.includes(k) && v !== "" && v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0),
  ).length;
}
