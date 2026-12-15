import { cleanQuery } from "./query";

/** Target for the bulk delete protocol: either explicit ids OR all=true (+ optional module filters). */
export type BulkTarget = { ids: string[] } | { all: true; filters?: Record<string, string | undefined> };

export const MAX_BULK_IDS = 100;

/**
 * Build query params for DELETE /api/<module>/bulk.
 * Rules: exactly one of ids / all=true; module filters only with all=true; max 100 ids.
 */
export function buildBulkDeleteParams(target: BulkTarget): Record<string, string> {
  if ("ids" in target) {
    const ids = target.ids.map((s) => String(s).trim()).filter(Boolean);
    if (ids.length === 0) throw new Error("هیچ موردی انتخاب نشده است.");
    if (ids.length > MAX_BULK_IDS) throw new Error(`حداکثر ${MAX_BULK_IDS.toLocaleString("fa-IR")} مورد را می‌توان یک‌جا حذف کرد.`);
    return { ids: ids.join(",") };
  }
  return { all: "true", ...cleanQuery(target.filters ?? {}) };
}
