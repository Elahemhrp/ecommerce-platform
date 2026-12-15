import { sanitizeQuery, splitMessages } from "./format";

export const API_BASE = import.meta.env["VITE_API_BASE_URL"] || "http://localhost:3000";

export type ApiResponse<T = any> = {
  success: boolean;
  message: string;
  data?: T;
  pagination?: any;
  meta?: Record<string, any>;
  errors?: string[];
};

export const NETWORK_MESSAGE = "ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.";

export class ApiError extends Error {
  status: number;
  messages: string[];
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.messages = splitMessages(message);
  }
}

/* ---------- token ---------- */
const TOKEN_KEY = "token";
export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (t: string | null) => {
  if (typeof window === "undefined") return;
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
};

type Opts = { query?: Record<string, unknown>; body?: unknown };

export async function api<T = any>(method: string, path: string, opts: Opts = {}): Promise<ApiResponse<T>> {
  const query = sanitizeQuery(opts.query);
  const qs = new URLSearchParams(query).toString();
  const token = getToken();
  let res: Response;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    res = await fetch(`${API_BASE}${path}${qs ? `?${qs}` : ""}`, {
      method,
      credentials: "omit",
      signal: ctrl.signal,
      headers: {
        ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : null,
    });
    clearTimeout(timer);
  } catch {
    // سرور در دسترس نیست: خطای واضح؛ هیچ داده‌ی ساختگی جایگزین نمی‌شود.
    throw new ApiError(0, NETWORK_MESSAGE);
  }
  if (res.status === 204) return { success: true, message: "" };
  const json = (await res.json().catch(() => ({ success: false, message: res.statusText }))) as ApiResponse<T>;
  if (!res.ok) throw new ApiError(res.status, json.message || res.statusText);
  return json;
}

export const errMessages = (e: unknown) =>
  e instanceof ApiError ? e.messages : [e instanceof Error ? e.message : "خطای ناشناخته"];
