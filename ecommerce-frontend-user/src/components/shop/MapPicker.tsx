import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapSearch } from "./MapSearch";

type Props = {
  lat: number; lng: number;
  onChange?: (lat: number, lng: number) => void;
  readOnly?: boolean;
  /** When this number changes the map flies to (lat, lng) at that zoom (e.g. after picking a province or city from a list). */
  zoom?: number | undefined;
};

const LAYER_KEY = "map-base-layer";
const remembered = () => { try { return localStorage.getItem(LAYER_KEY); } catch { return null; } };
const remember = (name: string) => { try { localStorage.setItem(LAYER_KEY, name); } catch { /* private mode: not important */ } };

const OSM = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';
const L_CLEAR = "نقشه واضح";
const L_STD = "نقشه استاندارد";
const L_SAT = "ماهواره";

export default function MapPicker({ lat, lng, onChange, readOnly, zoom }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const lastZoom = useRef(zoom);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    if (!el.current || map.current) return;
    // Half-step zoom and a gentler wheel make zooming smooth like Google Maps instead of jumping a whole level.
    const m = L.map(el.current, { zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 90, minZoom: 4, maxZoom: 19 }).setView([lat, lng], 13);

    // "{r}" asks the tile server for @2x tiles on high-density screens, so labels and roads stay sharp.
    const clear = L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", { subdomains: "abcd", maxZoom: 19, attribution: `${OSM} © <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>` });
    const std = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: OSM });
    const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Tiles © Esri — Maxar, Earthstar Geographics" });
    const bases: Record<string, L.TileLayer> = { [L_CLEAR]: clear, [L_STD]: std, [L_SAT]: sat };

    (bases[remembered() ?? ""] ?? clear).addTo(m);
    // If the sharp layer cannot be loaded (blocked or offline CDN), quietly fall back to the standard OpenStreetMap tiles.
    let failed = 0;
    clear.on("tileerror", () => { if (++failed === 4 && m.hasLayer(clear)) { m.removeLayer(clear); std.addTo(m); } });
    L.control.layers(bases, undefined, { position: "topright", collapsed: true }).addTo(m);
    m.on("baselayerchange", (e: L.LayersControlEvent) => remember(e.name));
    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(m);

    // divIcon (inline SVG) avoids Leaflet's default marker images, which bundlers fail to resolve.
    const pin = L.divIcon({
      className: "",
      html: '<svg width="32" height="40" viewBox="0 0 32 40" aria-hidden="true"><path d="M16 1C8 1 2 7 2 15c0 10 14 24 14 24s14-14 14-24C30 7 24 1 16 1z" fill="#F59E0B" stroke="#B45309" stroke-width="2"/><circle cx="16" cy="15" r="5.5" fill="#1e293b"/></svg>',
      iconSize: [32, 40],
      iconAnchor: [16, 39],
    });
    const mk = L.marker([lat, lng], { icon: pin, draggable: !readOnly, keyboard: !readOnly, title: "موقعیت انتخاب‌شده" }).addTo(m);
    marker.current = mk;
    if (!readOnly) {
      m.on("click", (e) => { mk.setLatLng(e.latlng); cb.current?.(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)); });
      mk.on("dragend", () => { const ll = mk.getLatLng(); cb.current?.(+ll.lat.toFixed(6), +ll.lng.toFixed(6)); });
    }
    map.current = m;
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const target = L.latLng(lat, lng);
    marker.current?.setLatLng(target);
    if (zoom !== undefined && zoom !== lastZoom.current) {
      lastZoom.current = zoom;
      m.flyTo(target, zoom, { duration: 0.9 }); // a province / city was picked from the lists
    } else if (!m.getBounds().pad(-0.1).contains(target)) {
      m.panTo(target); // keep the map still when the pin is already visible; only follow it when it left the screen
    }
  }, [lat, lng, zoom]);

  /** A search result was chosen: move the pin, zoom in, and report it like a click on the map. */
  const pickFound = (la: number, ln: number) => {
    marker.current?.setLatLng([la, ln]);
    map.current?.flyTo([la, ln], 16, { duration: 0.9 });
    cb.current?.(+la.toFixed(6), +ln.toFixed(6));
  };

  // `isolate` gives the map its own stacking context. Leaflet's panes and zoom buttons use z-index 400-1000,
  // which would otherwise paint over the sticky site header (z-40) and over dialogs.
  return (
    <div className="space-y-2">
      {!readOnly && <MapSearch onPick={pickFound} />}
      <div ref={el} dir="ltr" className="relative isolate z-0 h-80 w-full overflow-hidden rounded-xl border sm:h-[26rem]" />
    </div>
  );
}
