import { buildQueryString, type QueryParams } from "./query";

export const API_BASE = String(import.meta.env.VITE_API_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
export const NETWORK_MESSAGE = "ارتباط با سرور برقرار نشد. اتصال اینترنت یا روشن بودن سرور را بررسی کنید.";
export const FORBIDDEN_MESSAGE = "شما سطح دسترسی لازم برای انجام این عملیات را ندارید.";
const TOKEN_KEY = "admin_token";

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  pagination?: Record<string, number | boolean>;
  meta?: Record<string, unknown>;
  errors?: string[];
}

/** Mirrors the axios error shape (`error.response.data.message`) used across the UI. */
export class ApiError extends Error {
  status: number;
  data: ApiEnvelope<unknown> | null;
  response: { status: number; data: ApiEnvelope<unknown> | null };
  constructor(status: number, message: string, data: ApiEnvelope<unknown> | null) {
    super(message);
    this.status = status;
    this.data = data;
    this.response = { status, data };
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
export function setToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

/** Split joined backend errors ("a | b") into separate bullet items. */
export function errorMessages(err: unknown, fallback = "خطای ناشناخته رخ داد"): string[] {
  if (err instanceof ApiError) {
    const msgs: string[] = [];
    const raw = err.response?.data?.message ?? err.message;
    if (raw) msgs.push(...String(raw).split(" | "));
    const extra = err.response?.data?.errors;
    if (Array.isArray(extra)) for (const e of extra) if (!msgs.includes(e)) msgs.push(e);
    return msgs.map((m) => m.trim()).filter(Boolean);
  }
  if (err instanceof Error && err.message) return [err.message];
  return [fallback];
}

interface RawResult {
  status: number;
  json: ApiEnvelope<unknown> | null;
  text: string;
}

interface RequestOpts {
  query?: QueryParams;
  body?: unknown;
  signal?: AbortSignal;
}

async function rawRequest(method: string, path: string, opts: RequestOpts = {}): Promise<RawResult> {
  const qs = buildQueryString(opts.query);
  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(`${API_BASE}${path}${qs ? `?${qs}` : ""}`, {
      method,
      credentials: "omit",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
    const text = res.status === 204 ? "" : await res.text();
    let json: ApiEnvelope<unknown> | null = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, json, text };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    // سرور در دسترس نیست: خطای واضح؛ هیچ داده‌ی ساختگی جایگزین نمی‌شود.
    throw new ApiError(0, NETWORK_MESSAGE, null);
  }
}

export async function apiRequest<T>(method: string, path: string, opts: RequestOpts = {}): Promise<ApiEnvelope<T>> {
  const r = await rawRequest(method, path, opts);
  if (r.status === 204) return { success: true, message: "" };
  if (r.status >= 200 && r.status < 300) return (r.json as ApiEnvelope<T>) ?? { success: true, message: "" };
  if (r.status === 401 && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("admin:unauthorized"));
  }
  const message =
    r.status === 403 ? FORBIDDEN_MESSAGE : r.json?.message || `خطای سرور (${r.status.toLocaleString("fa-IR")})`;
  throw new ApiError(r.status, message, r.json);
}

/** آپلود تصویر (multipart) روی سرور؛ آدرس نهایی تصویر را برمی‌گرداند. */
export async function uploadImage(file: File, kind: "product" | "category" = "product"): Promise<string> {
  const fd = new FormData();
  fd.append("image", file);
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/uploads/${kind}-image`, { method: "POST", credentials: "omit", headers, body: fd });
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE, null);
  }
  const text = await res.text();
  let json: ApiEnvelope<unknown> | null = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (res.status === 401 && typeof window !== "undefined") window.dispatchEvent(new CustomEvent("admin:unauthorized"));
  if (res.status < 200 || res.status >= 300) {
    throw new ApiError(res.status, res.status === 403 ? FORBIDDEN_MESSAGE : json?.message || `خطای سرور (${res.status.toLocaleString("fa-IR")})`, json);
  }
  const url = (json?.data as { url?: string } | undefined)?.url;
  if (!url) throw new ApiError(res.status, "آدرس تصویر از سرور دریافت نشد.", json);
  return url;
}

/** Fetch a non-JSON resource (sitemap.xml / robots.txt) from the backend root. */
export async function apiText(path: string): Promise<{ status: number; text: string }> {
  const r = await rawRequest("GET", path);
  return { status: r.status, text: r.text };
}

export const api = {
  get: <T>(path: string, query?: QueryParams, signal?: AbortSignal) => apiRequest<T>("GET", path, { query, signal }),
  post: <T>(path: string, body?: unknown) => apiRequest<T>("POST", path, { body }),
  put: <T>(path: string, body?: unknown) => apiRequest<T>("PUT", path, { body }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>("PATCH", path, { body }),
  del: <T>(path: string, query?: QueryParams) => apiRequest<T>("DELETE", path, { query }),
};

/** Normalize the two pagination formats returned by the backend. */
export interface NormalizedPagination {
  total: number;
  page: number;
  totalPages: number;
  limit?: number;
  hasNext: boolean;
  hasPrev: boolean;
}
export function normalizePagination(p: Record<string, unknown> | undefined | null): NormalizedPagination {
  if (!p) return { total: 0, page: 1, totalPages: 1, hasNext: false, hasPrev: false };
  const total = Number(p.totalItems ?? p.total ?? 0);
  const page = Number(p.currentPage ?? p.page ?? 1);
  const totalPages = Math.max(1, Number(p.totalPages ?? 1));
  const limit = p.limit !== undefined ? Number(p.limit) : undefined;
  return {
    total,
    page,
    totalPages,
    limit,
    hasNext: p.hasNextPage !== undefined ? Boolean(p.hasNextPage) : page < totalPages,
    hasPrev: p.hasPrevPage !== undefined ? Boolean(p.hasPrevPage) : page > 1,
  };
}
