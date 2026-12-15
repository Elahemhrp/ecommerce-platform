import { useQuery } from "@tanstack/react-query";
import { ArrowUpDown, PackageSearch, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { faNum, price, toEnDigits } from "@/lib/format";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";
import { Empty, Pagination, Pill, Skel } from "./bits";
import { JalaliDatePicker } from "./JalaliDatePicker";
import { ProductCard, ViewSwitch, listCls, type Product } from "./ProductCard";

export const SORTS = [
  ["newest", "جدیدترین"], ["bestselling", "پرفروش‌ترین"], ["popular", "پربازدیدترین"],
  ["price_asc", "ارزان‌ترین"], ["price_desc", "گران‌ترین"], ["oldest", "قدیمی‌ترین"],
] as const;

type FilterData = {
  price: { min: number | null; max: number | null }; totalProducts: number; inStockCount: number;
  options: { key: string; title: string; type: string; unit: string | null; inherited: boolean; min?: number | null; max?: number | null; values?: { value: string | boolean; count: number }[] }[];
};

export type CatalogInit = { search?: string | undefined; sort?: string | undefined; inStock?: string | undefined };

/**
 * `top` is page-specific heading content (category hero, search title). On laptop and up it sits at the
 * top of the products pane so it scrolls away with the products instead of eating fixed screen height.
 * `panes` turns on the two-independent-scroll-panes layout (laptop and up). Full catalog pages set it;
 * the home page embeds Catalog inside a long page and leaves it off.
 */
export function Catalog({ categoryId, init, limit = 12, top, panes = false }: { categoryId?: string; init: CatalogInit; limit?: number; top?: ReactNode; panes?: boolean }) {
  const view = useUI((s) => s.view);
  const [page, setPage] = useState(1);
  // وقتی کاربر جستجو کرده، پیش‌فرض «مرتبط‌ترین» است (بک‌اند بر اساس امتیاز متن مرتب می‌کند).
  const [sort, setSort] = useState(init.sort || (init.search ? "relevance" : "newest"));
  const [inStock, setInStock] = useState(init.inStock === "true");
  const [minPrice, setMin] = useState("");
  const [maxPrice, setMax] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [opt, setOpt] = useState<Record<string, string[]>>({});
  const [num, setNum] = useState<Record<string, { min?: string; max?: string }>>({});
  const [createdFrom, setFrom] = useState("");
  const [createdTo, setTo] = useState("");

  useEffect(() => { setOpt({}); setNum({}); setPage(1); }, [categoryId]);
  useEffect(() => { setPage(1); }, [init.search, sort, inStock, minPrice, maxPrice, tags, opt, num, createdFrom, createdTo]);

  const filters = useQuery({
    queryKey: ["filters", categoryId],
    queryFn: async () => (await api<FilterData>("GET", "/api/products/filters", { query: { category: categoryId } })).data!,
  });

  const query = useMemo(() => {
    const q: Record<string, unknown> = { page, limit, search: init.search, category: categoryId, minPrice, maxPrice, inStock: inStock ? "true" : "", tags: tags.slice(0, 10).join(","), sort: sort === "relevance" ? undefined : sort, createdFrom, createdTo };
    for (const [k, v] of Object.entries(opt)) if (v.length) q[`options[${k}]`] = v.join(",");
    for (const [k, v] of Object.entries(num)) { q[`options[${k}][min]`] = v.min; q[`options[${k}][max]`] = v.max; }
    return q;
  }, [page, limit, init.search, categoryId, minPrice, maxPrice, inStock, tags, sort, opt, num, createdFrom, createdTo]);

  const products = useQuery({ queryKey: ["products", query], queryFn: () => api<Product[]>("GET", "/api/products", { query }), placeholderData: (p) => p });

  const f = filters.data;
  const activeCount = [inStock, !!(minPrice || maxPrice), tags.length > 0, !!(createdFrom || createdTo)].filter(Boolean).length
    + Object.values(opt).filter((v) => v.length).length + Object.values(num).filter((v) => v.min || v.max).length;
  const reset = () => { setMin(""); setMax(""); setTags([]); setOpt({}); setNum({}); setInStock(false); setFrom(""); setTo(""); };

  const panel = (
    <div className="space-y-6">
      {f && (
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-muted p-3"><p className="text-lg font-black">{faNum(f.totalProducts)}</p><p className="text-xs text-muted-foreground">کل کالاها</p></div>
          <div className="rounded-xl bg-success/10 p-3 text-success"><p className="text-lg font-black">{faNum(f.inStockCount)}</p><p className="text-xs">کالای موجود</p></div>
        </div>
      )}
      <div className="flex items-center justify-between"><span className="text-sm font-medium">فقط کالاهای موجود</span><Switch checked={inStock} onCheckedChange={setInStock} dir="ltr" /></div>
      <div className="space-y-2">
        <p className="text-sm font-bold">محدوده قیمت (تومان)</p>
        {f?.price.min != null && <p className="text-xs text-muted-foreground">از {price(f.price.min)} تا {price(f.price.max)}</p>}
        {f?.price.min != null && f.price.max != null && (
          <input type="range" min={f.price.min} max={f.price.max} step={100000} value={Number(maxPrice) || f.price.max} onChange={(e) => setMax(e.target.value)} className="w-full accent-[var(--gold)]" dir="ltr" />
        )}
        <div className="flex gap-2">
          <Input placeholder="از" value={minPrice} onChange={(e) => setMin(toEnDigits(e.target.value).replace(/\D/g, ""))} inputMode="numeric" />
          <Input placeholder="تا" value={maxPrice} onChange={(e) => setMax(toEnDigits(e.target.value).replace(/\D/g, ""))} inputMode="numeric" />
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-bold">برچسب‌ها</p>
        <form onSubmit={(e) => { e.preventDefault(); const t = tagInput.trim(); if (t && tags.length < 10 && !tags.includes(t)) setTags([...tags, t]); setTagInput(""); }}>
          <Input placeholder="مثلا: پرچمدار ↵" value={tagInput} onChange={(e) => setTagInput(e.target.value)} />
        </form>
        <div className="flex flex-wrap gap-1">{tags.map((t) => <button key={t} onClick={() => setTags(tags.filter((x) => x !== t))}><Pill t="gold">{t}<X className="size-3" /></Pill></button>)}</div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-bold">تاریخ افزودن</p>
        <div className="grid gap-2">
          <JalaliDatePicker label="تاریخ شروع افزودن" placeholder="از تاریخ" value={createdFrom} onChange={setFrom} />
          <JalaliDatePicker label="تاریخ پایان افزودن" placeholder="تا تاریخ" value={createdTo} onChange={setTo} />
        </div>
      </div>
      {categoryId && f?.options.map((o) => (
        <div key={o.key} className="space-y-2 border-t pt-4">
          <p className="text-sm font-bold">{o.title} {o.unit && <span className="text-xs font-normal text-muted-foreground">({o.unit})</span>}</p>
          {o.type === "number" ? (
            <div className="flex gap-2">
              <Input placeholder={o.min != null ? `حداقل ${faNum(o.min)}` : "حداقل"} value={num[o.key]?.min ?? ""} onChange={(e) => setNum({ ...num, [o.key]: { ...num[o.key], min: toEnDigits(e.target.value) } })} />
              <Input placeholder={o.max != null ? `حداکثر ${faNum(o.max)}` : "حداکثر"} value={num[o.key]?.max ?? ""} onChange={(e) => setNum({ ...num, [o.key]: { ...num[o.key], max: toEnDigits(e.target.value) } })} />
            </div>
          ) : (
            <div className="space-y-1.5">
              {o.values?.map((v) => {
                const val = String(v.value);
                const on = opt[o.key]?.includes(val);
                return (
                  <label key={val} className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-sm hover:bg-muted">
                    <span className="flex items-center gap-2">
                      <input type="checkbox" checked={!!on} className="accent-[var(--gold)]" onChange={() => setOpt({ ...opt, [o.key]: on ? (opt[o.key] || []).filter((x) => x !== val) : [...(opt[o.key] || []), val] })} />
                      {typeof v.value === "boolean" ? (v.value ? "دارد" : "ندارد") : val}
                    </span>
                    <Pill>{faNum(v.count)}</Pill>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      ))}
      <Button variant="outline" className="w-full" onClick={reset}>حذف همه فیلترها</Button>
    </div>
  );

  return (
    <div className={cn("grid gap-6 lg:grid-cols-[280px_1fr]", panes && "lg:pane-shell lg:grid-rows-[minmax(0,1fr)] lg:gap-4 lg:overflow-hidden")}>
      {/* Pane 1 (right): filters. Own scrollbar on its right edge; the wheel never moves the products. */}
      <aside className={cn("hidden lg:block", panes && "lg:pane-scroll lg:pane-contain lg:min-h-0")}>
        <div className={cn(panes ? "pane-body lg:px-2 lg:py-6" : "sticky-below-header")}><div className="rounded-2xl border bg-card p-5">{filters.isLoading ? <Skel className="h-96" /> : panel}</div></div>
      </aside>
      {/* Pane 2 (left): products. Own scrollbar on its right edge; this is the pane the wheel scrolls. */}
      <div className={cn("min-w-0", panes && "lg:pane-scroll lg:min-h-0")}>
        <div className={cn(panes && "pane-body lg:px-2 lg:py-6")}>
        {top}
        <div className="mb-4 flex items-center justify-between gap-2">
          <ViewSwitch />
          <div className="flex items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="relative h-9 rounded-xl lg:hidden">
                  <SlidersHorizontal /> فیلترها
                  {activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-gold text-[10px] font-bold text-gold-foreground">{faNum(activeCount)}</span>}
                </Button>
              </SheetTrigger>
              <SheetContent side="right" dir="rtl" className="overflow-y-auto"><SheetHeader><SheetTitle>فیلترها</SheetTitle></SheetHeader><div className="px-4 pb-6">{panel}</div></SheetContent>
            </Sheet>
            <label className="relative">
              <span className="sr-only">مرتب‌سازی</span>
              <ArrowUpDown className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-9 appearance-none rounded-xl border bg-card ps-8 pe-3 text-sm focus:border-gold focus:outline-none">
                {(init.search ? ([["relevance", "مرتبط‌ترین"], ...SORTS] as const) : SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
          </div>
        </div>
        {products.isLoading ? (
          <div className={listCls(view, "md:grid-cols-3")}>{Array.from({ length: 6 }).map((_, i) => <Skel key={i} className={view === "row" ? "h-36" : "aspect-[3/4]"} />)}</div>
        ) : products.data?.data?.length ? (
          <div className={cn(listCls(view, "md:grid-cols-3 xl:grid-cols-4"), products.isFetching && "opacity-60")}>{products.data.data.map((p) => <ProductCard key={p._id} p={p} layout={view} />)}</div>
        ) : (
          <Empty icon={<PackageSearch />} title="کالایی با این مشخصات یافت نشد" />
        )}
        <Pagination pagination={products.data?.pagination} onPage={setPage} />
        </div>
      </div>
    </div>
  );
}
