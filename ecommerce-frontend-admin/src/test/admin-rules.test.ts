import { describe, expect, it } from "vitest";
import { buildBulkDeleteParams } from "@/lib/admin/bulk";
import { cleanQuery, validateRanges } from "@/lib/admin/query";
import { ApiError, errorMessages, normalizePagination } from "@/lib/admin/api";
import { toEnDigits, formatPrice } from "@/lib/admin/format";

describe("bulk delete target rules", () => {
  it("sends only ids (comma separated) and never module filters", () => {
    expect(buildBulkDeleteParams({ ids: ["a", "b"] })).toEqual({ ids: "a,b" });
  });
  it("sends all=true with filters and strips empty filters", () => {
    expect(buildBulkDeleteParams({ all: true, filters: { category: "", expired: "true" } })).toEqual({ all: "true", expired: "true" });
  });
  it("rejects more than 100 ids", () => {
    expect(() => buildBulkDeleteParams({ ids: Array.from({ length: 101 }, (_, i) => String(i)) })).toThrow();
  });
});

describe("query helpers", () => {
  it("strips empty values and converts Persian digits", () => {
    expect(cleanQuery({ a: "", b: null, c: undefined, page: "۲", min: "٣٠" })).toEqual({ page: "2", min: "30" });
  });
  it("flags inverted ranges", () => {
    expect(validateRanges([{ kind: "date", from: "2026-05-02", to: "2026-05-01", label: "x" }])).toHaveLength(1);
    expect(validateRanges([{ kind: "number", from: "۵۰", to: "10", label: "x" }])).toHaveLength(1);
    expect(validateRanges([{ kind: "number", from: "10", to: "50", label: "x" }])).toHaveLength(0);
  });
  it("formats prices in Toman", () => {
    expect(formatPrice(1500)).toBe("۱٬۵۰۰ تومان");
    expect(toEnDigits("۰۹۱۲")).toBe("0912");
  });
});

describe("pagination & errors", () => {
  it("normalizes both pagination formats", () => {
    expect(normalizePagination({ total: 45, page: 2, totalPages: 5 })).toMatchObject({ total: 45, page: 2, totalPages: 5, hasNext: true, hasPrev: true });
    expect(normalizePagination({ totalItems: 9, currentPage: 1, totalPages: 1, limit: 10, hasNextPage: false, hasPrevPage: false })).toMatchObject({ total: 9, page: 1, hasNext: false });
  });
  it("splits joined backend messages into bullets", () => {
    const err = new ApiError(400, "x", { success: false, message: "ردیف 1: الف | ردیف 2: ب" });
    expect(errorMessages(err)).toEqual(["ردیف 1: الف", "ردیف 2: ب"]);
  });
});
