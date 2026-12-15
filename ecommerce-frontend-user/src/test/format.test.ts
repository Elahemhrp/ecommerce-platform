import { describe, expect, it } from "vitest";
import { normalizePagination, normalizePhone, sanitizeQuery, specValue, splitMessages, toEnDigits } from "@/lib/format";

describe("format rules", () => {
  it("normalizes Persian and Arabic digits to English", () => {
    expect(toEnDigits("۰۹۱۲٣٤5")).toBe("0912345");
  });
  it("strips empty query values", () => {
    expect(sanitizeQuery({ a: "", b: null, c: undefined, d: "x" })).toEqual({ d: "x" });
  });
  it("fixes inverted price ranges", () => {
    expect(sanitizeQuery({ minPrice: "500", maxPrice: "100" })).toEqual({ minPrice: "100", maxPrice: "500" });
  });
  it("splits joined validation messages on ' | '", () => {
    expect(splitMessages("الف. | ب.")).toEqual(["الف.", "ب."]);
  });
  it("normalizes +98 phone numbers", () => {
    expect(normalizePhone("+98۹۱۲۱۲۳۴۵۶۷")).toBe("09121234567");
  });
  it("handles both pagination formats", () => {
    expect(normalizePagination({ total: 30, page: 2, totalPages: 3 })).toEqual({ page: 2, totalPages: 3, total: 30 });
    expect(normalizePagination({ totalItems: 7, currentPage: 1, totalPages: 1 })).toEqual({ page: 1, totalPages: 1, total: 7 });
  });
});

describe("specValue (Persian spec formatting)", () => {
  it("formats numbers with Persian digits and Persian GB unit", () => {
    expect(specValue(8, "GB")).toBe("۸ گیگابایت");
    expect(specValue("512", "GB")).toBe("۵۱۲ گیگابایت");
  });
  it("rewrites values with an embedded Latin unit", () => {
    expect(specValue("GB 8")).toBe("۸ گیگابایت");
    expect(specValue("512GB")).toBe("۵۱۲ گیگابایت");
  });
  it("keeps decimals and Persian units", () => {
    expect(specValue(13.6, "اینچ")).toBe("۱۳٫۶ اینچ");
  });
  it("leaves model names with Latin letters untouched", () => {
    expect(specValue("Core i9")).toBe("Core i9");
  });
  it("renders booleans and lists", () => {
    expect(specValue(true)).toBe("دارد");
    expect(specValue(false)).toBe("ندارد");
    expect(specValue(["مشکی", "طلایی"])).toBe("مشکی، طلایی");
  });
});
