import { API_BASE } from "./api";

export type PublicResult<T> = { status: number; data: T | null };

/**
 * Plain GET for route loaders (public data only, no token).
 *
 * It deliberately does NOT use `api()` (which throws): a failure here just returns
 * `{ status: 0, data: null }` and the page falls back to client-side loading. Never throws.
 */
export async function publicGet<T = any>(path: string, timeoutMs = 4000): Promise<PublicResult<T>> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${API_BASE}${path}`, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (!r.ok) return { status: r.status, data: null };
    const j = (await r.json()) as { data?: T };
    return { status: r.status, data: j?.data ?? null };
  } catch {
    return { status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}
