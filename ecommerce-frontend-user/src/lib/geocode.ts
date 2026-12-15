import { useCallback, useRef, useState } from "react";
import { findCity, findProvince, normFa } from "./iran-geo";
import { toEnDigits } from "./format";

/** What we can fill in from a map point. Every field is optional: only what the geocoder knows.
 *  The postal code is deliberately not here: OpenStreetMap's postcodes in Iran are unreliable, so the user types it. */
export type MapAddress = { province?: string; city?: string; address?: string; /** which service answered (set by reverseGeocode) */ source?: "osm" | "bdc"; /** raw key fields of the reply, shown in dev builds only */ debug?: string };

type NominatimAddress = Record<string, string | undefined>;
type NominatimReply = { address?: NominatimAddress } | null | undefined;

/** Turn an OpenStreetMap (Nominatim) reverse-geocoding reply into our province / city / address fields. */
export function parseNominatim(reply: NominatimReply): MapAddress | null {
  const a = reply?.address;
  if (!a) return null;

  // The province NAME is what the user sees, so it wins; the ISO code is only the fallback when the name is missing or unknown.
  const province = findProvince(a["state"] ?? a["province"]) ?? findProvince(undefined, a["ISO3166-2-lvl4"]);
  if (!province) return null; // outside Iran or not recognisable: let the user fill the form by hand

  // First candidate that is one of the province's known cities wins; otherwise keep the best raw place name.
  const candidates = [a["city"], a["town"], a["municipality"], a["village"], a["county"], a["city_district"]].filter((x): x is string => !!x);
  const known = candidates.map((c) => findCity(province.name, c)).find(Boolean);
  const raw = candidates.map((c) => normFa(c)).find(Boolean);
  const city = known ?? raw;

  const hood = a["suburb"] ?? a["neighbourhood"] ?? a["quarter"] ?? a["city_district"];
  const plaque = a["house_number"] ? `پلاک ${a["house_number"]}` : "";
  const road = a["road"] ?? a["pedestrian"] ?? a["residential"];
  const address = [hood && normFa(hood) !== normFa(city) ? hood : "", road, plaque].filter(Boolean).join("، ");

  const out: MapAddress = {};
  out.province = province.name;
  if (city) out.city = city;
  if (address) out.address = address;
  return Object.keys(out).length ? out : null;
}

/** GET a JSON document. Gives up after `ms`, and stops early when the caller's signal aborts. */
async function getJson(url: string, signal?: AbortSignal, ms = 8000): Promise<unknown> {
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), ms);
  const onAbort = () => c.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(url, { signal: c.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

type BdcReply = {
  countryCode?: string; principalSubdivision?: string; principalSubdivisionCode?: string; city?: string; locality?: string;
  localityInfo?: { administrative?: { name?: string; isoCode?: string; adminLevel?: number }[] };
} | null | undefined;

const hasPersian = (s?: string) => !!s && /[\u0600-\u06FF]/.test(s);

/** Backup geocoder (BigDataCloud) reply -> province / city. It has no street data, so `address` stays empty. */
export function parseBigDataCloud(r: BdcReply): MapAddress | null {
  if (!r || (r.countryCode && r.countryCode !== "IR")) return null;
  const admin = r.localityInfo?.administrative ?? [];
  const province = findProvince(r.principalSubdivision, r.principalSubdivisionCode) ?? admin.map((a) => findProvince(a.name, a.isoCode)).find(Boolean);
  if (!province) return null;
  const byDetail = [...admin].sort((a, b) => (b.adminLevel ?? 0) - (a.adminLevel ?? 0)).map((a) => a.name);
  const candidates = [r.city, r.locality, ...byDetail].filter((x): x is string => !!x);
  const known = candidates.map((c) => findCity(province.name, c)).find(Boolean);
  const raw = [r.city, r.locality].filter(hasPersian).map((c) => normFa(c)).find(Boolean);
  const city = known ?? raw;
  return city ? { province: province.name, city } : { province: province.name };
}

type OverpassWay = { tags?: Record<string, string>; geometry?: { lat: number; lon: number }[] };

/** Metres between two points (equirectangular approximation: plenty for a few dozen metres). */
function metres(aLat: number, aLng: number, bLat: number, bLng: number) {
  const k = 111_320, dx = (bLng - aLng) * k * Math.cos((aLat * Math.PI) / 180), dy = (bLat - aLat) * k;
  return Math.hypot(dx, dy);
}

/**
 * Nominatim often returns no street for small cities even though the street is drawn on the map.
 * Ask Overpass for named roads within `radius` m and take the closest one. Returns null when none (or on any failure).
 */
export async function nearestStreet(lat: number, lng: number, signal?: AbortSignal, radius = 40): Promise<string | null> {
  try {
    const q = `[out:json][timeout:6];way(around:${radius},${lat},${lng})[highway][name];out tags geom;`;
    const data = (await getJson(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(q)}`, signal, 6000)) as { elements?: OverpassWay[] };
    let best: { name: string; d: number } | null = null;
    for (const w of data.elements ?? []) {
      const name = w.tags?.["name:fa"] ?? w.tags?.["name"];
      if (!name) continue;
      const d = Math.min(...(w.geometry ?? []).map((g) => metres(lat, lng, g.lat, g.lon)));
      if (Number.isFinite(d) && (!best || d < best.d)) best = { name: normFa(name), d };
    }
    return best?.name ?? null;
  } catch { return null; }
}

/**
 * Ask what is at this point: OpenStreetMap (Nominatim) first, and if it is unreachable or knows nothing,
 * a second free geocoder, so one blocked or slow service does not break the form.
 * Returns null when nothing usable came back.
 */
export async function reverseGeocode(lat: number, lng: number, signal?: AbortSignal): Promise<MapAddress | null> {
  let answered = false; // did at least one service reply (even with "nothing here")?
  try {
    const raw = (await getJson(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=fa&lat=${lat}&lon=${lng}`, signal)) as NominatimReply;
    answered = true;
    const r = parseNominatim(raw);
    console.info("[geocode] OpenStreetMap raw reply:", raw, "->", r);
    if (r) {
      // No street in the Nominatim reply? Look for the nearest named road ourselves.
      const hasRoad = !!(raw?.address?.["road"] ?? raw?.address?.["pedestrian"] ?? raw?.address?.["residential"]);
      if (!hasRoad) {
        const street = await nearestStreet(lat, lng, signal);
        if (street) r.address = [r.address, street].filter(Boolean).join("، ");
      }
      return { ...r, source: "osm", debug: describeRaw(raw) };
    }
  } catch (e) { console.warn("[geocode] Nominatim failed:", e); }
  if (signal?.aborted) return null;
  try {
    const r = parseBigDataCloud((await getJson(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=fa`, signal)) as BdcReply);
    answered = true;
    if (r) { console.info("[geocode] BigDataCloud:", r); return { ...r, source: "bdc" }; }
  } catch (e) { console.warn("[geocode] BigDataCloud failed:", e); }
  if (!answered && !signal?.aborted) throw new GeocodeUnreachable();
  return null;
}

/** Every geocoding service failed to answer (blocked, offline, rate-limited) — different from "nothing at this point". */
export class GeocodeUnreachable extends Error {
  constructor() { super("geocoders unreachable"); }
}

const describeRaw = (raw: NominatimReply) =>
  ["state", "ISO3166-2-lvl4", "county", "city", "town", "municipality", "village"].map((k) => `${k}=${raw?.address?.[k] ?? "-"}`).join(" | ");

/** Toast text for the user: short, no technical details. The raw geocoder reply goes to the console in dev builds instead. */
export function fillMessage(r: MapAddress): string {
  if (import.meta.env?.DEV && r.debug) console.info("[geocode] fields:", r.debug);
  const place = [r.province, r.city].filter(Boolean).join("، ");
  if (r.address) return `موقعیت شما ثبت شد (${place}). لطفاً آدرس را بررسی و در صورت نیاز کامل‌تر کنید.`;
  return `استان و شهر (${place}) از روی نقشه تکمیل شد. لطفاً نشانی دقیق (خیابان، کوچه، پلاک) را خودتان بنویسید.`;
}

export const MSG_NOT_FOUND = "آدرس این نقطه به‌صورت خودکار پیدا نشد؛ استان، شهر و آدرس را خودتان وارد کنید.";
export const MSG_UNREACHABLE = "ارتباط با سرویس آدرس‌یابی برقرار نشد (اینترنت، فیلترینگ یا VPN را بررسی کنید)؛ استان، شهر و آدرس را دستی وارد کنید.";

export type PlaceHit = { name: string; lat: number; lng: number };

/** Keep only search results that have a name and usable coordinates. */
export function parseSearchHits(list: unknown): PlaceHit[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((h: { display_name?: string; lat?: string; lon?: string } | null) => {
    const lat = Number(h?.lat), lng = Number(h?.lon);
    return h?.display_name && Number.isFinite(lat) && Number.isFinite(lng) ? [{ name: h.display_name, lat, lng }] : [];
  });
}

/**
 * Find places in Iran by name (city, neighbourhood, street…) through OpenStreetMap's Nominatim.
 * Throws when the request fails, so the UI can tell "nothing found" apart from "search is down".
 * Nominatim's usage policy forbids search-as-you-type, so call this on submit only.
 */
export async function searchPlaces(query: string, signal?: AbortSignal, limit = 6): Promise<PlaceHit[]> {
  const q = toEnDigits(query).replace(/ي/g, "ی").replace(/ك/g, "ک").trim();
  if (q.length < 2) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=${limit}&countrycodes=ir&accept-language=fa&q=${encodeURIComponent(q)}`;
  return parseSearchHits(await getJson(url, signal));
}

export type AreaPoint = { lat: number; lng: number; zoom: number };

/** Where is this province / city on the map? Used when the user picks them from the lists, to move the pin there. */
export async function findArea(province: string, city: string, signal?: AbortSignal): Promise<AreaPoint | null> {
  const p = province.trim(), c = city.trim();
  if (!p) return null;
  const [hit] = await searchPlaces(c ? `${c}، ${p}` : `استان ${p}`, signal, 1);
  return hit ? { lat: hit.lat, lng: hit.lng, zoom: c ? 12 : 8 } : null;
}

/**
 * Hook for forms with a map: call `lookup(lat, lng)` when the user drops the pin.
 * Resolves with the address, `null` when it could not be found, or `undefined` when a newer
 * pick replaced this one (ignore it). `pending` drives the "looking up the address…" hint.
 */
export function useMapAddress() {
  const [pending, setPending] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  const failure = useRef(MSG_NOT_FOUND);
  const lookup = useCallback(async (lat: number, lng: number): Promise<MapAddress | null | undefined> => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setPending(true);
    let r: MapAddress | null = null;
    failure.current = MSG_NOT_FOUND;
    try { r = await reverseGeocode(lat, lng, c.signal); } catch { failure.current = MSG_UNREACHABLE; }
    if (c.signal.aborted) return undefined;
    setPending(false);
    return r;
  }, []);

  const areaCtl = useRef<AbortController | null>(null);
  /** The user picked a province / city from the lists: find that place so the map can move there. Null when unknown. */
  const locateArea = useCallback(async (province: string, city: string): Promise<AreaPoint | null> => {
    areaCtl.current?.abort();
    const c = new AbortController();
    areaCtl.current = c;
    try {
      const r = await findArea(province, city, c.signal);
      return c.signal.aborted ? null : r;
    } catch {
      return null;
    }
  }, []);
  /** Why the last `lookup` returned null: "nothing there" or "the service could not be reached". */
  const failMessage = () => failure.current;
  return { pending, lookup, locateArea, failMessage };
}
