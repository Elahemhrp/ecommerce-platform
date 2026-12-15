import { describe, expect, it } from "vitest";
import { addressToCheckout, blankAddress } from "@/lib/address-book";
import { validateShipping, type ShippingForm } from "@/lib/checkout-rules";
import { parseBigDataCloud, parseNominatim } from "@/lib/geocode";
import { PROVINCES, citiesOf, findCity, findProvince, withCurrent } from "@/lib/iran-geo";

const ok: ShippingForm = { firstName: "الهام", lastName: "رضایی", province: "تهران", city: "تهران", address: "خیابان ولیعصر، پلاک ۱۲", postalCode: "1234567890", recipientPhone: "09123456789" };

describe("province / city data", () => {
  it("has all 31 provinces, each with cities and a unique ISO code", () => {
    expect(PROVINCES).toHaveLength(31);
    expect(new Set(PROVINCES.map((p) => p.iso)).size).toBe(31);
    for (const p of PROVINCES) expect(p.cities.length).toBeGreaterThan(5);
  });
  it("finds a province by name (with or without the prefix, Arabic letters) or ISO code", () => {
    expect(findProvince("استان تهران")?.name).toBe("تهران");
    expect(findProvince("خراسان رضوي")?.name).toBe("خراسان رضوی");
    expect(findProvince(undefined, "IR-30")?.name).toBe("خراسان رضوی");
    expect(findProvince("Nowhere")).toBeUndefined();
  });
  it("only lists cities of the chosen province", () => {
    expect(citiesOf("اصفهان")).toContain("کاشان");
    expect(citiesOf("اصفهان")).not.toContain("تبریز");
    expect(findCity("آذربایجان شرقی", "شهرستان تبریز")).toBe("تبریز");
  });
  it("keeps a saved value that is not in the official list", () => {
    expect(withCurrent(["الف"], "ب")).toEqual(["ب", "الف"]);
    expect(withCurrent(["الف"], "الف")).toEqual(["الف"]);
  });
});

describe("reverse geocoding reply", () => {
  it("fills province, city and address from an OSM reply and ignores its postcode", () => {
    const r = parseNominatim({ address: { state: "استان تهران", "ISO3166-2-lvl4": "IR-07", city: "تهران", suburb: "منطقه ۶", road: "خیابان ولیعصر", house_number: "12", postcode: "1966733115" } });
    expect(r).toEqual({ province: "تهران", city: "تهران", address: "منطقه ۶، خیابان ولیعصر، پلاک 12" });
  });
  it("uses the ISO code when the state name is missing", () => {
    expect(parseNominatim({ address: { "ISO3166-2-lvl4": "IR-04", town: "کاشان" } })).toEqual({ province: "اصفهان", city: "کاشان" });
  });
  it("returns null outside Iran or when nothing is known", () => {
    expect(parseNominatim({ address: { state: "Istanbul", city: "Istanbul" } })).toBeNull();
    expect(parseNominatim(null)).toBeNull();
  });
});

describe("backup geocoder reply", () => {
  it("finds province by ISO code and city by name, without street data", () => {
    expect(parseBigDataCloud({ countryCode: "IR", principalSubdivision: "Ardabil Province", principalSubdivisionCode: "IR-03", city: "گرمی" })).toEqual({ province: "اردبیل", city: "گرمی" });
  });
  it("skips a Latin-script city name and rejects other countries", () => {
    expect(parseBigDataCloud({ countryCode: "IR", principalSubdivisionCode: "IR-07", city: "Tehran" })).toEqual({ province: "تهران" });
    expect(parseBigDataCloud({ countryCode: "TR", principalSubdivision: "Istanbul" })).toBeNull();
  });
});

describe("shipping form validation", () => {
  it("accepts a complete form", () => {
    expect(validateShipping(ok)).toEqual({});
  });
  it("rejects every empty required field with its own message", () => {
    const e = validateShipping({ firstName: "", lastName: " ", province: "", city: "", address: "", postalCode: "", recipientPhone: "" });
    expect(Object.keys(e).sort()).toEqual(["address", "city", "firstName", "lastName", "postalCode", "province", "recipientPhone"]);
    expect(e.city).toBe("ابتدا استان را انتخاب کنید.");
  });
  it("asks for a city when only the province is chosen", () => {
    expect(validateShipping({ ...ok, city: "" }).city).toBe("شهر را انتخاب کنید.");
  });
  it("checks the recipient mobile number", () => {
    expect(validateShipping({ ...ok, recipientPhone: "0912" }).recipientPhone).toContain("معتبر نیست");
    expect(validateShipping({ ...ok, recipientPhone: "۰۹۱۲۳۴۵۶۷۸۹" })).toEqual({});
  });
  it("checks the postal code length and a minimal address", () => {
    expect(validateShipping({ ...ok, postalCode: "123" }).postalCode).toBe("کد پستی باید ۱۰ رقم باشد.");
    expect(validateShipping({ ...ok, address: "کوچه" }).address).toContain("دقیق‌تر");
  });
});

describe("saved address → checkout form", () => {
  const cur = { firstName: "الف", lastName: "ب", recipientPhone: "09000000000" };
  const saved = { ...blankAddress(), recipient: "الهام محرم پور", phone: "+989121234567", province: "استان اردبیل", city: "گرمی", address: "خ. معلم", postalCode: "۵۶۹۱۷۱۲۳۴۵", latitude: 39.1, longitude: 48.1 };
  it("fills name, phone, place and coordinates from the card", () => {
    expect(addressToCheckout(saved, cur)).toEqual({
      firstName: "الهام", lastName: "محرم پور", recipientPhone: "09121234567",
      province: "اردبیل", city: "گرمی", address: "خ. معلم", postalCode: "5691712345", latitude: 39.1, longitude: 48.1,
    });
  });
  it("keeps the typed name and phone when the saved address has none", () => {
    const r = addressToCheckout({ ...saved, recipient: "", phone: "" }, cur);
    expect(r.firstName).toBe("الف");
    expect(r.recipientPhone).toBe("09000000000");
  });
});
