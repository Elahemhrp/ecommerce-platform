import { useSyncExternalStore } from "react";
import { API_BASE } from "./api";

/**
 * وضعیت دسترسی به سرور (بک‌اند).
 * وقتی یک کوئری اولیهٔ صفحه به‌خاطر قطع بودن سرور شکست بخورد، `down` روشن می‌شود و
 * به‌جای صفحه، کارت «سرور در دسترس نیست» نشان داده می‌شود (رجوع کنید به ServerDown).
 */
let down = false;
const subs = new Set<() => void>();

export function setServerDown(value: boolean) {
  // روی سرور (SSR) هیچ‌وقت روشن نمی‌شود؛ این وضعیت فقط مربوط به مرورگر است.
  if (typeof window === "undefined" || value === down) return;
  down = value;
  subs.forEach((f) => f());
}

export function useServerDown(): boolean {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    () => down,
    () => false,
  );
}

/** آیا سرور جواب می‌دهد؟ هر پاسخ HTTP غیر از خطاهای ۵xx (مثل 502/503/504 پروکسی) یعنی سرور بالاست. */
export async function pingServer(timeoutMs = 5000): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${String(API_BASE).replace(/\/$/, "")}/api/health`, { signal: ctrl.signal, cache: "no-store", credentials: "omit" });
    return res.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
