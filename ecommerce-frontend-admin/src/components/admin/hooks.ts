import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiEnvelope } from "@/lib/admin/api";
import { cleanQuery, type QueryParams } from "@/lib/admin/query";
import type { Category, User } from "@/lib/admin/types";

export const AdminContext = createContext<{ admin: User | null; logout?: () => void }>({ admin: null });
export const useCurrentAdmin = () => useContext(AdminContext).admin;
export const useAdminLogout = () => useContext(AdminContext).logout;

/** List/read query. */
export function useAdminQuery<T>(path: string | null, params: QueryParams = {}, opts: { enabled?: boolean } = {}) {
  const clean = cleanQuery(params);
  return useQuery<ApiEnvelope<T>>({
    queryKey: ["admin", path, clean],
    queryFn: ({ signal }) => api.get<T>(path as string, clean, signal),
    enabled: !!path && opts.enabled !== false,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useInvalidateAdmin() {
  const qc = useQueryClient();
  return useCallback(() => qc.invalidateQueries({ queryKey: ["admin"] }), [qc]);
}

/** Generic filter state with page/limit handling (page resets when filters change). */
export function useFilters<T extends Record<string, string>>(initial: T) {
  const [filters, setFilters] = useState<T>(initial);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const set = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }, []);
  const patch = useCallback((p: Partial<T>) => {
    setFilters((f) => ({ ...f, ...p }));
    setPage(1);
  }, []);
  const reset = useCallback(() => {
    setFilters(initial);
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return {
    filters,
    set,
    patch,
    reset,
    page,
    setPage,
    limit,
    setLimit: (l: number) => {
      setLimit(l);
      setPage(1);
    },
  };
}

/** Keep sending the last valid params while the UI shows range validation errors. */
export function useValidParams(params: QueryParams, errors: string[]): QueryParams {
  const last = useRef(params);
  if (errors.length === 0) last.current = params;
  return last.current;
}

export function useSelection<T extends string | number>() {
  const [selected, setSelected] = useState<Set<T>>(new Set());
  return useMemo(
    () => ({
      selected,
      count: selected.size,
      ids: [...selected],
      has: (id: T) => selected.has(id),
      toggle: (id: T) =>
        setSelected((s) => {
          const n = new Set(s);
          if (n.has(id)) n.delete(id);
          else n.add(id);
          return n;
        }),
      setPage: (ids: T[], on: boolean) =>
        setSelected((s) => {
          const n = new Set(s);
          ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
          return n;
        }),
      clear: () => setSelected(new Set()),
    }),
    [selected],
  );
}

/** All categories (admin list, max page size) for selectors and tree computations. */
export function useAllCategories() {
  const q = useAdminQuery<Category[]>("/api/categories/admin/all", { limit: 100, sort: "order" });
  const list = q.data?.data ?? [];
  const parentOf = (c: Category) => (c.parent && typeof c.parent === "object" ? c.parent._id : (c.parent as string | null)) ?? null;
  const byId = new Map(list.map((c) => [c._id, c]));
  const pathTitle = (c: Category): string => {
    const parts = [c.title];
    let p = parentOf(c);
    let guard = 0;
    while (p && byId.has(p) && guard++ < 10) {
      const pc = byId.get(p)!;
      parts.unshift(pc.title);
      p = parentOf(pc);
    }
    return parts.join(" › ");
  };
  const descendantsOf = (id: string): Set<string> => {
    const out = new Set<string>();
    const walk = (pid: string) => list.forEach((c) => parentOf(c) === pid && !out.has(c._id) && (out.add(c._id), walk(c._id)));
    walk(id);
    return out;
  };
  const options = list
    .map((c) => ({ value: c._id, label: pathTitle(c) }))
    .sort((a, b) => a.label.localeCompare(b.label, "fa"));
  return { ...q, list, options, parentOf, pathTitle, descendantsOf, byId };
}
