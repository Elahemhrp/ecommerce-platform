import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { showCartAdded, showCartRemoved } from "@/components/shop/CartToast";
import { ApiError, api, errMessages, setToken } from "./api";
import type { SavedAddress } from "./address-book";
import { normalizeCats } from "./category-tree";

export type User = {
  _id: string; phoneNumber: string; role: "user" | "admin"; isActive: boolean; firstName?: string; lastName?: string;
  email?: string; address?: string; avatar?: string; lastLogin?: string; createdAt?: string; hasPassword?: boolean;
  location?: { type: "Point"; coordinates: [number, number]; province?: string; city?: string; address?: string; postalCode?: string };
  /** Address book stored on the server (GET/PUT /api/users/addresses). */
  addresses?: SavedAddress[];
};
export type Cart = {
  items: { productId: string; title: string; slug: string; price: number; quantity: number; image: string | null; stock: number; itemTotal: number }[];
  discount: { code: string; type: "percentage" | "fixed"; value: number; discountAmount: number } | null;
  totalAmount: number; discountAmount: number; finalAmount: number;
};

/* ---------- guest cart (visitors who are not logged in) ----------
 * Kept in localStorage and merged into the server cart as soon as the visitor signs in. */
const GUEST_KEY = "guest-cart";
export type GuestProduct = { title: string; slug: string; price: number; stock: number; image: string | null };
type GuestItem = GuestProduct & { productId: string; quantity: number };
const readGuest = (): GuestItem[] => {
  if (typeof window === "undefined") return [];
  try { const v = JSON.parse(localStorage.getItem(GUEST_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
};
const writeGuest = (items: GuestItem[]) => {
  if (typeof window === "undefined") return;
  try { if (items.length) localStorage.setItem(GUEST_KEY, JSON.stringify(items)); else localStorage.removeItem(GUEST_KEY); } catch { /* storage full or blocked */ }
};
const guestCart = (items: GuestItem[]): Cart => {
  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  return { items: items.map((i) => ({ ...i, itemTotal: i.price * i.quantity })), discount: null, totalAmount: total, discountAmount: 0, finalAmount: total };
};
const clampQty = (q: number, stock: number) => Math.max(1, Math.min(100, stock, q));
/** Product -> the snapshot a guest cart needs (so it can render without the server). */
export const toGuestProduct = (p: { title: string; slug: string; price: number; stock: number; images?: string[] }): GuestProduct =>
  ({ title: p.title, slug: p.slug, price: p.price, stock: p.stock, image: p.images?.[0] ?? null });
const NEED_LOGIN_DISCOUNT = "برای استفاده از کد تخفیف ابتدا وارد حساب کاربری شوید.";

export const toastErr = (e: unknown) => errMessages(e).forEach((m) => toast.error(m));
export const showDevOtp = (otp?: string) => {
  if (otp) toast.info(`کد تایید (حالت توسعه): ${otp}`, { duration: 20000, action: { label: "کپی", onClick: () => navigator.clipboard?.writeText(otp) } });
};

export function useAuth() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const q = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try { return (await api<User>("GET", "/api/auth/me")).data ?? null; } catch (e) {
        // قطع بودن سرور را قورت نمی‌دهیم (وگرنه کاربر واردشده «خارج‌شده» به نظر می‌رسد و کارت «سرور در دسترس نیست» نمی‌آید)
        if (e instanceof ApiError && e.status === 0) throw e;
        return null;
      }
    },
    staleTime: 60_000,
  });
  const signIn = (token: string, user: User) => {
    setToken(token);
    qc.setQueryData(["me"], user);
    qc.invalidateQueries({ queryKey: ["cart"] });
    qc.invalidateQueries({ queryKey: ["recs"] });
    void mergeGuestCart();
  };
  /** Move what the visitor put in the cart before signing in into their account's cart. */
  const mergeGuestCart = async () => {
    const items = readGuest();
    if (!items.length) return;
    writeGuest([]);
    for (const i of items) {
      try { await api("POST", "/api/cart", { body: { productId: i.productId, quantity: i.quantity } }); } catch { /* out of stock or removed: skip it */ }
    }
    qc.setQueryData(["cart", undefined], guestCart([]));
    qc.invalidateQueries({ queryKey: ["cart"] });
  };
  const logout = async () => {
    try { await api("POST", "/api/auth/logout"); } catch { /* ignore */ }
    setToken(null);
    // Leave first, then clear the session: otherwise a protected page (dashboard, checkout)
    // flashes its "please log in" screen before the redirect to home happens.
    await nav({ to: "/" });
    qc.setQueryData(["me"], null);
    qc.removeQueries({ queryKey: ["cart"] });
    toast.success("از حساب کاربری خارج شدید");
  };
  return { user: q.data ?? null, loading: q.isLoading, signIn, logout, refresh: () => qc.invalidateQueries({ queryKey: ["me"] }) };
}

const emptyCart: Cart = { items: [], discount: null, totalAmount: 0, discountAmount: 0, finalAmount: 0 };

type CartVars = { productId: string; quantity: number; product?: GuestProduct };

export function useCart() {
  const nav = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const guest = !user;
  const q = useQuery({
    queryKey: ["cart", user?._id],
    queryFn: async () => (guest ? guestCart(readGuest()) : (await api<Cart>("GET", "/api/cart")).data ?? emptyCart),
  });
  const set = (c?: Cart) => qc.setQueryData(["cart", user?._id], c ?? emptyCart);
  const mk = <V,>(fn: (v: V) => Promise<any>, success?: string | (() => void)) =>
    useMutation({ mutationFn: fn, onSuccess: (r: any) => { if (r?.data !== undefined || r === null) set(r?.data); if (typeof success === "function") success(); else if (success) toast.success(r?.message || success); }, onError: toastErr });
  const add = mk(async (v: CartVars) => {
    if (!guest) return api<Cart>("POST", "/api/cart", { body: { productId: v.productId, quantity: v.quantity } });
    const items = readGuest();
    const cur = items.find((i) => i.productId === v.productId);
    const snap = v.product ?? cur;
    if (!snap) throw new Error("افزودن به سبد خرید انجام نشد.");
    const next = cur
      ? items.map((i) => (i.productId === v.productId ? { ...i, ...(v.product ?? {}), quantity: clampQty(i.quantity + v.quantity, snap.stock) } : i))
      : [...items, { ...snap, productId: v.productId, quantity: clampQty(v.quantity, snap.stock) }];
    writeGuest(next);
    return { data: guestCart(next) };
  }, () => showCartAdded(() => void nav({ to: "/cart" })));
  const update = mk(async (v: CartVars) => {
    if (!guest) return api<Cart>("PUT", `/api/cart/${v.productId}`, { body: { quantity: v.quantity } });
    const next = readGuest().map((i) => (i.productId === v.productId ? { ...i, quantity: clampQty(v.quantity, i.stock) } : i));
    writeGuest(next);
    return { data: guestCart(next) };
  });
  const remove = mk(async (id: string) => {
    if (!guest) return api<Cart>("DELETE", `/api/cart/${id}`);
    const next = readGuest().filter((i) => i.productId !== id);
    writeGuest(next);
    return { data: guestCart(next) };
  }, () => showCartRemoved(() => void nav({ to: "/cart" })));
  const clear = useMutation({
    mutationFn: async () => { if (guest) writeGuest([]); else await api("DELETE", "/api/cart"); },
    onSuccess: () => { set(emptyCart); toast.success("سبد خرید خالی شد"); },
    onError: toastErr,
  });
  const applyDiscount = mk(async (code: string) => {
    if (guest) throw new Error(NEED_LOGIN_DISCOUNT);
    return api<Cart>("POST", "/api/cart/discount", { body: { code } });
  }, "کد تخفیف اعمال شد");
  const removeDiscount = mk(async () => {
    if (guest) throw new Error(NEED_LOGIN_DISCOUNT);
    return api<Cart>("DELETE", "/api/cart/discount");
  }, "کد تخفیف حذف شد");
  const cart = q.data ?? emptyCart;
  return { cart, count: cart.items.reduce((s, i) => s + i.quantity, 0), loading: q.isLoading, add, update, remove, clear, applyDiscount, removeDiscount, reload: () => qc.invalidateQueries({ queryKey: ["cart"] }) };
}

/** All active categories as a flat list with `parent` normalised to an id. Refreshes often so renamed
 *  categories (new slug) and new sub-categories show up without waiting for a long cache to expire. */
export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async () => normalizeCats((await api<any[]>("GET", "/api/categories")).data ?? []),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function getSessionId() {
  let s = sessionStorage.getItem("sid");
  if (!s) { s = "s-" + Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("sid", s); }
  return s;
}
