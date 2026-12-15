import { useSyncExternalStore } from "react";

/** Tiny global UI store for overlays shared between header, bottom nav, footer and pages. */
export type ViewMode = "grid" | "row";
type UI = { menu: null | "menu" | "cats"; support: boolean; enamad: boolean; view: ViewMode };
const initial: UI = { menu: null, support: false, enamad: false, view: "grid" };
let state: UI = initial;
const subs = new Set<() => void>();

export function setUI(patch: Partial<UI>) {
  state = { ...state, ...patch };
  if (patch.view) { try { localStorage.setItem("view-mode", patch.view); } catch { /* ignore */ } }
  subs.forEach((f) => f());
}
export function hydrateUI() {
  try { const v = localStorage.getItem("view-mode"); if (v === "row" || v === "grid") setUI({ view: v }); } catch { /* ignore */ }
}
export function useUI<T>(sel: (s: UI) => T): T {
  return useSyncExternalStore(
    (cb) => { subs.add(cb); return () => { subs.delete(cb); }; },
    () => sel(state),
    () => sel(initial),
  );
}
