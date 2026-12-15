import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { FolderTree, History, ImageOff, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { price } from "@/lib/format";
import { cn } from "@/lib/utils";

type Suggest = {
  query: string;
  products: { id: string; title: string; slug: string; price: number; image: string | null; inStock: boolean; categoryTitle: string | null }[];
  categories: { title: string; slug: string; count?: number }[];
};

const RECENT_KEY = "recent-searches";
const readRecent = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
};
const saveRecent = (q: string) => {
  try {
    const next = [q, ...readRecent().filter((x) => x !== q)].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
};

/** Debounced value (so we don't hit the API on every key press). */
function useDebounced<T>(value: T, ms = 220) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

type Row =
  | { kind: "search"; label: string; q: string }
  | { kind: "recent"; q: string }
  | { kind: "category"; title: string; slug: string }
  | { kind: "product"; p: Suggest["products"][number] };

/**
 * Search field with an orange submit button (left), live suggestions (products + categories) and recent searches.
 * Keyboard: ↑/↓ to move, Enter to open, Esc to close.
 */
export function SearchBar({ placeholder = "جستجوی نام محصول، دسته‌بندی و ...", onDone, className }: { placeholder?: string; onDone?: () => void; className?: string }) {
  const nav = useNavigate();
  const urlQ = useRouterState({ select: (s) => ((s.location.search as { search?: string } | undefined)?.search ?? "") });
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const boxRef = useRef<HTMLFormElement>(null);
  const listId = useId();

  // After a search the field shows the current term (and follows back/forward navigation)
  useEffect(() => setQ(typeof urlQ === "string" ? urlQ : ""), [urlQ]);

  const term = q.trim();
  const debounced = useDebounced(term);
  const sug = useQuery({
    queryKey: ["search-suggest", debounced],
    enabled: open && debounced.length >= 1,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async () => (await api<Suggest>("GET", "/api/search/suggest", { query: { q: debounced, limit: 6 } })).data ?? { query: debounced, products: [], categories: [] },
  });

  const rows: Row[] = useMemo(() => {
    if (!term) return recent.map((r) => ({ kind: "recent" as const, q: r }));
    const out: Row[] = [{ kind: "search", label: term, q: term }];
    const data = sug.data;
    if (data) {
      for (const c of data.categories) out.push({ kind: "category", title: c.title, slug: c.slug });
      for (const p of data.products) out.push({ kind: "product", p });
    }
    return out;
  }, [term, recent, sug.data]);

  useEffect(() => setActive(-1), [rows.length, term]);

  // close on outside click
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open]);

  const finish = () => {
    setOpen(false);
    onDone?.();
  };
  const runSearch = (text: string) => {
    const t = text.trim();
    if (t) saveRecent(t);
    setQ(t);
    void nav({ to: "/products", search: { search: t || undefined } as any });
    finish();
  };
  const choose = (r: Row) => {
    if (r.kind === "search" || r.kind === "recent") return runSearch(r.q);
    if (term) saveRecent(term);
    if (r.kind === "category") void nav({ to: "/category/$slug", params: { slug: r.slug } });
    else void nav({ to: "/product/$slug", params: { slug: r.p.slug } });
    finish();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setOpen(false);
    if (!rows.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? rows.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0 && open) {
      e.preventDefault();
      const row = rows[active];
      if (row) choose(row);
    }
  };

  const showPanel = open && rows.length > 0;
  return (
    <form
      ref={boxRef}
      role="search"
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        runSearch(q);
      }}
    >
      <Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setRecent(readRecent());
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label="جستجو"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        enterKeyHint="search"
        className="h-11 w-full rounded-2xl border border-transparent bg-muted ps-11 pe-[5.25rem] text-sm transition placeholder:text-muted-foreground focus:border-gold/60 focus:bg-card focus:outline-none sm:pe-32"
      />
      {q && (
        <button
          type="button"
          aria-label="پاک کردن جستجو"
          onClick={() => {
            setQ("");
            setOpen(true);
          }}
          className="absolute end-[3.15rem] top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-border hover:text-foreground sm:end-[6.6rem]"
        >
          <X className="size-4" />
        </button>
      )}
      <button
        type="submit"
        aria-label="جستجو"
        className="absolute end-1.5 top-1/2 inline-flex h-8 -translate-y-1/2 items-center gap-1.5 rounded-xl bg-gold px-3 text-sm font-bold text-gold-foreground shadow-sm transition hover:brightness-105 active:scale-95 sm:px-4"
      >
        <Search className="size-4 sm:hidden" />
        <span className="hidden sm:inline">جستجو</span>
      </button>

      {showPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-lg">
          {!term && (
            <div className="flex items-center justify-between px-4 pt-3 text-xs text-muted-foreground">
              <span>جستجوهای اخیر</span>
              <button
                type="button"
                className="hover:text-foreground"
                onClick={() => {
                  try {
                    localStorage.removeItem(RECENT_KEY);
                  } catch {
                    /* ignore */
                  }
                  setRecent([]);
                }}
              >
                پاک کردن
              </button>
            </div>
          )}
          <ul id={listId} role="listbox" className="max-h-[70vh] overflow-y-auto py-1.5">
            {rows.map((r, i) => (
              <li key={`${r.kind}-${i}`} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(r)}
                  className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-start text-sm", i === active ? "bg-muted" : "hover:bg-muted/60")}
                >
                  {r.kind === "search" && (
                    <>
                      <Search className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">
                        جستجوی «<b>{r.label}</b>»
                      </span>
                    </>
                  )}
                  {r.kind === "recent" && (
                    <>
                      <History className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{r.q}</span>
                    </>
                  )}
                  {r.kind === "category" && (
                    <>
                      <FolderTree className="size-4 shrink-0 text-gold" />
                      <span className="truncate">
                        دسته‌بندی: <b>{r.title}</b>
                      </span>
                    </>
                  )}
                  {r.kind === "product" && (
                    <>
                      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted">
                        {r.p.image ? <img src={r.p.image} alt="" loading="lazy" className="size-full object-cover" /> : <ImageOff className="size-4 text-muted-foreground" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 leading-5">{r.p.title}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{r.p.categoryTitle}</span>
                      </span>
                      <span className="shrink-0 text-xs font-bold text-gold">{r.p.inStock ? price(r.p.price) : "ناموجود"}</span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {term && sug.isFetching && !sug.data && <p className="px-4 pb-3 text-xs text-muted-foreground">در حال جستجو…</p>}
          {term && sug.data && sug.data.products.length === 0 && sug.data.categories.length === 0 && !sug.isFetching && (
            <p className="px-4 pb-3 text-xs text-muted-foreground">محصولی برای «{term}» پیدا نشد؛ عبارت دیگری را امتحان کنید.</p>
          )}
        </div>
      )}
    </form>
  );
}
