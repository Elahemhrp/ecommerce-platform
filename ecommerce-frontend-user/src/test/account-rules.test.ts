import { describe, expect, it } from "vitest";
import { blankAddress, fromServerLocation, locationBody, removeAddress, setDefaultAddress, upsertAddress } from "@/lib/address-book";
import { faDigits, isValidCardNumber, isValidNationalId, isValidRefundAccount, isValidSheba } from "@/lib/format";

const a = (id: string, isDefault = false) => ({ ...blankAddress(), id, address: "x", isDefault });

describe("Persian identifiers", () => {
  it("renders order IDs and postal codes in Persian digits without separators", () => {
    expect(faDigits("#1024")).toBe("#۱۰۲۴");
    expect(faDigits("1234567890")).toBe("۱۲۳۴۵۶۷۸۹۰");
  });
  it("validates national IDs with the check digit", () => {
    expect(isValidNationalId("0084575948")).toBe(true);
    expect(isValidNationalId("۰۰۸۴۵۷۵۹۴۸")).toBe(true);
    expect(isValidNationalId("0084575947")).toBe(false);
    expect(isValidNationalId("1111111111")).toBe(false);
  });
  it("validates Sheba and card numbers for refunds", () => {
    expect(isValidSheba("IR062960000000100324200001")).toBe(true);
    expect(isValidSheba("IR062960000000100324200002")).toBe(false);
    expect(isValidCardNumber("6219861034529007")).toBe(true);
    expect(isValidCardNumber("6219861034529008")).toBe(false);
    expect(isValidRefundAccount("۶۲۱۹-۸۶۱۰-۳۴۵۲-۹۰۰۷")).toBe(true);
  });
});

describe("address book", () => {
  it("makes the first saved address the default", () => {
    expect(upsertAddress([], a("1"))[0]!.isDefault).toBe(true);
  });
  it("keeps exactly one default when another is chosen", () => {
    const list = setDefaultAddress([a("1", true), a("2")], "2");
    expect(list.filter((x) => x.isDefault).map((x) => x.id)).toEqual(["2"]);
  });
  it("promotes another address when the default is deleted", () => {
    const list = removeAddress([a("1", true), a("2")], "1");
    expect(list).toHaveLength(1);
    expect(list[0]!.isDefault).toBe(true);
  });
  it("sends coordinates and only filled text fields to the account location", () => {
    expect(locationBody({ ...a("1"), province: "تهران", city: " ", latitude: 35, longitude: 51 })).toEqual({ longitude: 51, latitude: 35, province: "تهران", address: "x" });
  });
  it("seeds the book from the saved account location", () => {
    expect(fromServerLocation({ coordinates: [51, 35], city: "تهران" })?.isDefault).toBe(true);
    expect(fromServerLocation(undefined)).toBeNull();
  });
});
