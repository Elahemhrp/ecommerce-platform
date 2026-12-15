import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "./api";
import { fromServerLocation, locationBody, ensureDefault, type SavedAddress } from "./address-book";
import { normalizePagination, normalizePhone, toEnDigits } from "./format";
import type { User } from "./hooks";
import type { Product } from "@/components/shop/ProductCard";

/**
 * Browser-only state keyed per user. Used for account extras the REST contract has no field for
 * (extra addresses, national ID, refund account, hidden wishlist items).
 */
export function useLocalState<T>(key: string | null, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!key) return;
    try { const raw = localStorage.getItem(key); setValue(raw ? (JSON.parse(raw) as T) : initial); } catch { /* ignore */ }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const n = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      if (key) try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* ignore */ }
      return n;
    });
  }, [key]);
  return [value, set, ready] as const;
}

export const fullName = (u?: Pick<User, "firstName" | "lastName"> | null) => [u?.firstName, u?.lastName].filter(Boolean).join(" ");

export function useProfile(enabled = true) {
  return useQuery({ queryKey: ["profile"], enabled, queryFn: async () => (await api<User>("GET", "/api/users/profile")).data! });
}

/** Body item for PUT /api/users/addresses: invalid optional values are dropped so one bad old entry cannot block the whole save. */
const toServerAddress = (a: SavedAddress) => ({
  id: a.id, title: a.title.trim().slice(0, 60), recipient: a.recipient.trim().slice(0, 101),
  phone: /^09\d{9}$/.test(normalizePhone(a.phone)) ? normalizePhone(a.phone) : "",
  province: a.province, city: a.city, address: a.address.trim(),
  postalCode: /^\d{10}$/.test(toEnDigits(a.postalCode)) ? toEnDigits(a.postalCode) : "",
  latitude: a.latitude, longitude: a.longitude, isDefault: a.isDefault,
});

/**
 * Address book. The server is the source of truth (`user.addresses`, so addresses follow the account to every device);
 * the browser copy is only a cache / fallback. Older browser-only lists are uploaded once automatically.
 * The default address is also copied to the account location by the server.
 */
export function useAddressBook(user: User | null) {
  const qc = useQueryClient();
  const [local, setLocal, ready] = useLocalState<SavedAddress[]>(user ? `zs-addresses:${user._id}` : null, []);
  const serverList = user?.addresses ?? [];
  const seed = fromServerLocation(user?.location, fullName(user), user?.phoneNumber ?? "");
  const list = serverList.length ? serverList : local.length ? local : seed ? [seed] : [];

  /** Saves the whole list on the server. Rejects when the server refuses it, so callers can show the message. */
  const save = useCallback(async (next: SavedAddress[]) => {
    const fixed = ensureDefault(next);
    setLocal(fixed);
    const r = await api<User>("PUT", "/api/users/addresses", { body: { addresses: fixed.map(toServerAddress) } });
    if (r.data) { qc.setQueryData(["profile"], r.data); qc.setQueryData(["me"], r.data); }
    return r;
  }, [qc, setLocal]);

  // One-time migration: addresses that only exist in this browser go to the account.
  const migrated = useRef(false);
  useEffect(() => {
    if (!user || !ready || migrated.current) return;
    migrated.current = true;
    if (!serverList.length && local.length) save(local).catch(() => { toast.error("آدرس‌های ذخیره‌شده روی حساب شما همگام نشد؛ بعدا دوباره تلاش می‌شود."); migrated.current = false; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id, ready]);

  const syncDefault = async (a: SavedAddress) => {
    const r = await api<User>("PATCH", "/api/users/location", { body: locationBody(a) });
    if (r.data) { qc.setQueryData(["profile"], r.data); qc.setQueryData(["me"], r.data); }
    return r;
  };
  return { list, ready, save, syncDefault };
}

export function useProfileExtras(user: User | null) {
  return useLocalState<{ nationalId: string; refundAccount: string }>(user ? `zs-profile-extra:${user._id}` : null, { nationalId: "", refundAccount: "" });
}

export type Interaction = { _id: string; action: string; createdAt: string; timeSpent?: number; metadata?: { deviceType?: string; timeSpent?: number }; productId: { _id: string; title: string; slug: string; price: number; images?: string[]; stock?: number } };
export type WishProduct = Interaction["productId"];
export const interactionsQuery = {
  queryKey: ["myinteractions"],
  queryFn: async () => (await api<Interaction[]>("GET", "/api/interactions/me", { query: { limit: 50 } })).data ?? [],
};

export const wishlistQuery = {
  queryKey: ["wishlist"],
  queryFn: async () => (await api<Interaction[]>("GET", "/api/interactions/wishlist")).data ?? [],
};

/**
 * Wishlist stored on the server (GET /api/interactions/wishlist, POST /api/interactions with action "wishlist",
 * DELETE /api/interactions/wishlist/:productId). Add/remove update the heart instantly (optimistic) and roll back on error.
 */
export function useWishlist(user: User | null) {
  const qc = useQueryClient();
  const key = wishlistQuery.queryKey;
  const q = useQuery({ ...wishlistQuery, enabled: !!user });
  const items = q.data ?? [];
  const has = (productId: string) => items.some((i) => i.productId?._id === productId);
  const settle = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: interactionsQuery.queryKey });
  };
  const add = useMutation({
    mutationFn: (p: WishProduct) => api("POST", "/api/interactions", { body: { productId: p._id, action: "wishlist" } }),
    onMutate: async (p) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Interaction[]>(key);
      qc.setQueryData<Interaction[]>(key, [{ _id: `tmp-${p._id}`, action: "wishlist", createdAt: new Date().toISOString(), productId: p }, ...(prev ?? [])]);
      return { prev };
    },
    onError: (_e, _p, ctx) => qc.setQueryData(key, ctx?.prev),
    onSettled: settle,
  });
  const remove = useMutation({
    mutationFn: (productId: string) => api("DELETE", `/api/interactions/wishlist/${productId}`),
    onMutate: async (productId) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Interaction[]>(key);
      qc.setQueryData<Interaction[]>(key, (prev ?? []).filter((i) => i.productId?._id !== productId));
      return { prev };
    },
    onError: (_e, _p, ctx) => qc.setQueryData(key, ctx?.prev),
    onSettled: settle,
  });
  return { items, loading: q.isLoading, has, add, remove, busy: add.isPending || remove.isPending };
}

export const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;

/** Per-status order totals read from each list's pagination (limit=1 keeps the payload tiny). */
export function useOrderCounts(enabled = true) {
  const keys = ["", ...ORDER_STATUSES];
  const res = useQueries({
    queries: keys.map((status) => ({
      queryKey: ["orders", "count", status], enabled,
      queryFn: async () => normalizePagination((await api<unknown[]>("GET", "/api/orders/my-orders", { query: { status, limit: 1 } })).pagination).total,
    })),
  });
  const counts = Object.fromEntries(keys.map((k, i) => [k, res[i]?.data ?? 0])) as Record<string, number>;
  return { counts, active: (counts["pending"] ?? 0) + (counts["processing"] ?? 0) + (counts["shipped"] ?? 0), loading: res.some((r) => r.isLoading) };
}

export function useTicketCount(enabled = true) {
  return useQuery({
    queryKey: ["tickets", "count"], enabled,
    queryFn: async () => normalizePagination((await api<unknown[]>("GET", "/api/support", { query: { limit: 1 } })).pagination).total,
  });
}

/** Product lookups by id (order items only carry productId/title/price). */
export function useProductsById(ids: string[]) {
  const uniq = [...new Set(ids.filter(Boolean))];
  const res = useQueries({
    queries: uniq.map((id) => ({
      queryKey: ["product-by-id", id], staleTime: 300_000, retry: false,
      queryFn: async () => (await api<Product>("GET", `/api/products/${id}`)).data ?? null,
    })),
  });
  const map: Record<string, Product | null | undefined> = {};
  uniq.forEach((id, i) => { map[id] = res[i]?.data; });
  return map;
}
