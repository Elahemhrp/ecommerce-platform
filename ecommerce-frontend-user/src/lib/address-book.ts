import { normalizePhone, toEnDigits } from "./format";
import { findProvince } from "./iran-geo";

/** Pure address-book rules. Exactly one address is the default whenever the list is non-empty. */
export type SavedAddress = {
  id: string; title: string; recipient: string; phone: string;
  province: string; city: string; address: string; postalCode: string;
  latitude: number; longitude: number; isDefault: boolean;
};

export const TEHRAN = { latitude: 35.6892, longitude: 51.389 };

export const blankAddress = (): SavedAddress => ({
  id: "a-" + Math.random().toString(36).slice(2, 10), title: "", recipient: "", phone: "",
  province: "", city: "", address: "", postalCode: "", ...TEHRAN, isDefault: false,
});

/** Keep a single default: none → first one, several → first flagged one. */
export function ensureDefault(list: SavedAddress[]): SavedAddress[] {
  if (!list.length) return list;
  const idx = list.findIndex((a) => a.isDefault);
  const keep = idx === -1 ? 0 : idx;
  return list.map((a, i) => ({ ...a, isDefault: i === keep }));
}

export const setDefaultAddress = (list: SavedAddress[], id: string) =>
  ensureDefault(list.map((a) => ({ ...a, isDefault: a.id === id })));

export function upsertAddress(list: SavedAddress[], addr: SavedAddress): SavedAddress[] {
  const exists = list.some((a) => a.id === addr.id);
  const next = exists ? list.map((a) => (a.id === addr.id ? addr : a)) : [...list, addr];
  return addr.isDefault ? setDefaultAddress(next, addr.id) : ensureDefault(next);
}

export const removeAddress = (list: SavedAddress[], id: string) => ensureDefault(list.filter((a) => a.id !== id));

export const defaultAddress = (list: SavedAddress[]) => list.find((a) => a.isDefault) ?? list[0] ?? null;

type ServerLocation = { coordinates: [number, number]; province?: string; city?: string; address?: string; postalCode?: string };

/** Build the first address-book entry from the location saved on the account. */
export function fromServerLocation(loc: ServerLocation | undefined, recipient = "", phone = ""): SavedAddress | null {
  if (!loc?.coordinates) return null;
  return {
    id: "server", title: "آدرس اصلی", recipient, phone,
    province: loc.province || "", city: loc.city || "", address: loc.address || "", postalCode: loc.postalCode || "",
    longitude: loc.coordinates[0], latitude: loc.coordinates[1], isDefault: true,
  };
}

/** Body for PATCH /api/users/location (replaces the whole location; empty text fields are omitted). */
export function locationBody(a: SavedAddress) {
  const body: Record<string, unknown> = { longitude: a.longitude, latitude: a.latitude };
  for (const k of ["province", "city", "address", "postalCode"] as const) if (a[k].trim()) body[k] = a[k].trim();
  return body;
}

/**
 * Checkout form values for a saved address (clicking an address card fills the form with these).
 * Name and phone keep their current value when the saved address has none.
 */
export function addressToCheckout(a: SavedAddress, current: { firstName: string; lastName: string; recipientPhone: string }) {
  const [first, ...rest] = a.recipient.trim().split(/\s+/).filter(Boolean);
  const phone = a.phone ? normalizePhone(a.phone) : "";
  return {
    firstName: first ?? current.firstName,
    lastName: rest.length ? rest.join(" ") : current.lastName,
    recipientPhone: phone ? toEnDigits(phone).replace(/\D/g, "").slice(0, 11) : current.recipientPhone,
    province: findProvince(a.province)?.name ?? a.province,
    city: a.city,
    address: a.address,
    postalCode: toEnDigits(a.postalCode).replace(/\D/g, "").slice(0, 10),
    latitude: a.latitude,
    longitude: a.longitude,
  };
}
