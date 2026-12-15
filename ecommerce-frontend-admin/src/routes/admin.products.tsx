import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, GitBranch, HelpCircle, ImageOff, Info, Package, Pencil, Plus, Star, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { CardActions, CardFields, CellRow, DataCard, DesktopTable, MobileList, MobileState, Pill, RowActions, Td, Th } from "@/components/admin/DataTable";
import { BulkBar } from "@/components/admin/BulkBar";
import { BulkCreateModal } from "@/components/admin/BulkCreateModal";
import { BulkDeleteModal } from "@/components/admin/BulkDeleteModal";
import { ConfirmDialog, Mono, PageHeader, Panel, Spinner, TableEmpty, TableLoading } from "@/components/admin/common";
import { DateRangeField, Field, FilterCard, NumberInput, NumberRangeField, SearchInput, SelectField } from "@/components/admin/fields";
import { SeoFields } from "@/components/admin/SeoFields";
import { resolveSeo } from "@/lib/admin/seo";
import { TagInput } from "@/components/admin/TagInput";
import { useAdminQuery, useAllCategories, useFilters, useInvalidateAdmin, useSelection, useValidParams } from "@/components/admin/hooks";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { ErrorBullets, toastError, toastSuccess } from "@/components/admin/notify";
import { api, errorMessages, uploadImage } from "@/lib/admin/api";
import type { BulkTarget } from "@/lib/admin/bulk";
import { formatDate, formatNumber, formatPrice, parseNum, refId } from "@/lib/admin/format";
import { countActiveFilters, validateRanges, type QueryParams } from "@/lib/admin/query";
import type { CategoryOption, Product } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/products")({
  head: () => ({
    meta: [
      { title: "مدیریت محصولات | پنل فروشگاه" },
      { name: "description", content: "مدیریت محصولات با فرم ویژگی‌های پویا، فیلتر پیشرفته و ایجاد گروهی." },
      { property: "og:title", content: "مدیریت محصولات | پنل فروشگاه" },
      { property: "og:description", content: "مدیریت محصولات با فرم ویژگی‌های پویا، فیلتر پیشرفته و ایجاد گروهی." },
    ],
  }),
  component: ProductsPage,
});

const INITIAL = { search: "", category: "", minPrice: "", maxPrice: "", inStock: "", createdFrom: "", createdTo: "", sort: "newest" };

interface FilterOption {
  key: string;
  title: string;
  type: string;
  unit?: string;
  values?: Array<{ value: string; count?: number } | string>;
  min?: number;
  max?: number;
}

function ProductsPage() {
  const f = useFilters(INITIAL);
  const cats = useAllCategories();
  const sel = useSelection<string>();
  const invalidate = useInvalidateAdmin();
  const [tags, setTags] = useState<string[]>([]);
  const [optEq, setOptEq] = useState<Record<string, string[]>>({});
  const [optRange, setOptRange] = useState<Record<string, { min: string; max: string }>>({});

  useEffect(() => {
    setOptEq({});
    setOptRange({});
  }, [f.filters.category]);

  const facets = useAdminQuery<{ options?: FilterOption[] }>(f.filters.category ? "/api/products/filters" : null, { category: f.filters.category });
  const facetOptions = facets.data?.data?.options ?? [];

  const errors = validateRanges([
    { kind: "number", from: f.filters.minPrice, to: f.filters.maxPrice, label: "قیمت" },
    { kind: "date", from: f.filters.createdFrom, to: f.filters.createdTo, label: "تاریخ ایجاد" },
    ...Object.entries(optRange).map(([k, r]) => ({ kind: "number" as const, from: r.min, to: r.max, label: facetOptions.find((o) => o.key === k)?.title ?? k })),
  ]);
  const dynamic: QueryParams = {};
  for (const [k, vals] of Object.entries(optEq)) if (vals.length) dynamic[`options[${k}]`] = vals;
  for (const [k, r] of Object.entries(optRange)) {
    if (r.min) dynamic[`options[${k}][min]`] = r.min;
    if (r.max) dynamic[`options[${k}][max]`] = r.max;
  }
  const params = useValidParams({ ...f.filters, tags, ...dynamic, page: f.page, limit: f.limit }, errors);
  const q = useAdminQuery<Product[]>("/api/products", params);
  const rows = q.data?.data ?? [];
  const pageIds = rows.map((r) => r._id);

  const [form, setForm] = useState<{ open: boolean; product: Product | null }>({ open: false, product: null });
  const [bulkCreate, setBulkCreate] = useState(false);
  const [bulkTarget, setBulkTarget] = useState<BulkTarget | null>(null);
  const [del, setDel] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function doDelete() {
    if (!del) return;
    setDeleting(true);
    try {
      await api.del(`/api/products/${del._id}`);
      toastSuccess(`محصول «${del.title}» حذف شد`, "نظرات و تعاملات مرتبط نیز حذف شدند.");
      await invalidate();
      setDel(null);
    } catch (e) {
      toastError(e);
    } finally {
      setDeleting(false);
    }
  }

  const activeCount = countActiveFilters(f.filters, ["sort"]) + (tags.length ? 1 : 0) + Object.keys(dynamic).length;
  const catLabel = cats.options.find((o) => o.value === f.filters.category)?.label;

  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader
        title="مدیریت محصولات"
        description="کاتالوگ محصولات، ویژگی‌های پویا و موجودی انبار"
        icon={<Package className="h-5 w-5" />}
        actions={
          <>
            <Button variant="outline" onClick={() => setBulkCreate(true)}>
              <Upload /> ایجاد گروهی
            </Button>
            <Button variant="gold" onClick={() => setForm({ open: true, product: null })}>
              <Plus /> محصول جدید
            </Button>
          </>
        }
      />
      <FilterCard
        activeCount={activeCount}
        onReset={() => {
          f.reset();
          setTags([]);
          setOptEq({});
          setOptRange({});
        }}
        errors={errors}
        search={<SearchInput value={f.filters.search} onChange={(v) => f.set("search", v)} placeholder="جستجوی متنی در محصولات…" />}
        extra={
          <SelectField
            className="w-40"
            allLabel={false}
            value={f.filters.sort}
            onChange={(v) => f.set("sort", v)}
            options={[
              { value: "newest", label: "جدیدترین" },
              { value: "oldest", label: "قدیمی‌ترین" },
              { value: "price_asc", label: "ارزان‌ترین" },
              { value: "price_desc", label: "گران‌ترین" },
              { value: "popular", label: "پربازدیدترین" },
              { value: "bestselling", label: "پرفروش‌ترین" },
            ]}
          />
        }
      >
        <Field label="دسته‌بندی (شامل زیردسته‌ها)">
          <SelectField value={f.filters.category} onChange={(v) => f.set("category", v)} options={cats.options} />
        </Field>
        <NumberRangeField label="بازه قیمت (تومان)" min={f.filters.minPrice} max={f.filters.maxPrice} onChange={(a, b) => f.patch({ minPrice: a, maxPrice: b })} />
        <Field label="موجودی">
          <SelectField value={f.filters.inStock} onChange={(v) => f.set("inStock", v)} options={[{ value: "true", label: "فقط موجود" }, { value: "false", label: "ناموجود" }]} />
        </Field>
        <DateRangeField label="تاریخ ایجاد" from={f.filters.createdFrom} to={f.filters.createdTo} onChange={(a, b) => f.patch({ createdFrom: a, createdTo: b })} />
        <Field label="برچسب‌ها (حداکثر ۱۰)" className="sm:col-span-2">
          <TagInput value={tags} max={10} onChange={(t) => { setTags(t); f.setPage(1); }} />
        </Field>
        {f.filters.category && (
          <div className="space-y-3 rounded-lg border border-dashed border-primary/40 bg-card p-3 sm:col-span-2 lg:col-span-4">
            <div className="flex items-center gap-2 text-xs font-bold text-accent-foreground">
              <GitBranch className="h-4 w-4" /> فیلتر ویژگی‌های «{catLabel}»
              {facets.isFetching && <Spinner className="h-3 w-3" />}
            </div>
            {facetOptions.length === 0 && !facets.isPending && <p className="text-xs text-muted-foreground">ویژگی قابل فیلتری برای این دسته تعریف نشده است.</p>}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {facetOptions.map((o) =>
                o.type === "number" ? (
                  <NumberRangeField
                    key={o.key}
                    label={`${o.title}${o.unit ? ` (${o.unit})` : ""}`}
                    min={optRange[o.key]?.min ?? ""}
                    max={optRange[o.key]?.max ?? ""}
                    placeholder={[o.min != null ? `از ${o.min}` : "حداقل", o.max != null ? `تا ${o.max}` : "حداکثر"]}
                    onChange={(a, b) => {
                      setOptRange((s) => ({ ...s, [o.key]: { min: a, max: b } }));
                      f.setPage(1);
                    }}
                  />
                ) : (
                  <Field key={o.key} label={o.title}>
                    <div className="flex flex-wrap gap-1.5">
                      {(o.values ?? []).map((raw) => {
                        const val = typeof raw === "string" ? raw : raw.value;
                        const count = typeof raw === "string" ? undefined : raw.count;
                        const on = optEq[o.key]?.includes(val);
                        const label = o.type === "boolean" ? (val === "true" ? "بله" : "خیر") : val;
                        return (
                          <button
                            key={val}
                            onClick={() => {
                              setOptEq((s) => {
                                const cur = s[o.key] ?? [];
                                return { ...s, [o.key]: on ? cur.filter((x) => x !== val) : [...cur, val] };
                              });
                              f.setPage(1);
                            }}
                            className={cn("rounded-full border px-2.5 py-1 text-xs transition", on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50")}
                          >
                            {label}
                            {count !== undefined && <span className="ms-1 opacity-70">({formatNumber(count)})</span>}
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                ),
              )}
            </div>
          </div>
        )}
      </FilterCard>

      <BulkBar
        count={sel.count}
        onClear={sel.clear}
        onDeleteSelected={() => setBulkTarget({ ids: sel.ids })}
        onDeleteAll={() => setBulkTarget({ all: true, filters: { category: f.filters.category } })}
        allLabel={f.filters.category ? `حذف همه محصولات «${catLabel ?? "دسته"}»` : "حذف همه محصولات"}
      />

      <Panel className="rounded-2xl">
        {/* ── Mobile: data cards ── */}
        <MobileList>
          <MobileState loading={q.isPending} error={q.error} empty={rows.length === 0} onRetry={() => q.refetch()}>
            {rows.map((p) => (
              <DataCard
                key={p._id}
                selected={sel.has(p._id)}
                checkbox={<Checkbox className="mt-1.5" checked={sel.has(p._id)} onCheckedChange={() => sel.toggle(p._id)} aria-label={`انتخاب ${p.title}`} />}
                thumb={
                  p.images?.[0] ? (
                    <img src={p.images[0]} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" loading="lazy" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted"><ImageOff className="h-4 w-4 text-muted-foreground" /></div>
                  )
                }
                title={p.title}
                subtitle={<Mono className="block truncate">/{p.slug}</Mono>}
                badge={<Pill tone="navy">{typeof p.categoryId === "object" ? p.categoryId.title : "بدون دسته"}</Pill>}
                footer={
                  <CardActions>
                    <Button variant="outline" onClick={() => setForm({ open: true, product: p })}><Pencil /> ویرایش</Button>
                    <Button variant="soft-danger" onClick={() => setDel(p)}><Trash2 /> حذف</Button>
                  </CardActions>
                }
              >
                <CardFields
                  items={[
                    { label: "قیمت", value: formatPrice(p.price) },
                    { label: "موجودی", value: p.stock > 0 ? <Pill tone="success">{formatNumber(p.stock)} عدد</Pill> : <Pill tone="danger">ناموجود</Pill> },
                    { label: "امتیاز", value: <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-gold text-gold" />{formatNumber(p.averageRating ?? 0)} <span className="text-xs font-normal text-muted-foreground">({formatNumber(p.reviewCount ?? 0)})</span></span> },
                    { label: "بازدید / فروش", value: `${formatNumber(p.viewCount ?? 0)} / ${formatNumber(p.purchaseCount ?? 0)}` },
                    { label: "تاریخ ایجاد", value: <span className="text-xs">{formatDate(p.createdAt)}</span>, wide: true },
                  ]}
                />
              </DataCard>
            ))}
          </MobileState>
        </MobileList>

        {/* ── Desktop: balanced table ── */}
        <DesktopTable>
          <TableHeader>
            <TableRow>
              <Th className="w-10">
                <Checkbox checked={pageIds.length > 0 && pageIds.every((id) => sel.has(id))} onCheckedChange={(v) => sel.setPage(pageIds, Boolean(v))} aria-label="انتخاب همه" />
              </Th>
              <Th primary>محصول</Th>
              <Th>دسته</Th>
              <Th>قیمت</Th>
              <Th>موجودی</Th>
              <Th>برچسب‌ها</Th>
              <Th>بازدید / فروش</Th>
              <Th>امتیاز</Th>
              <Th>ایجاد</Th>
              <Th>عملیات</Th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isPending ? (
              <TableLoading cols={10} />
            ) : q.error || rows.length === 0 ? (
              <TableEmpty cols={10} error={q.error} onRetry={() => q.refetch()} />
            ) : (
              rows.map((p) => (
                <TableRow key={p._id} data-state={sel.has(p._id) ? "selected" : undefined}>
                  <Td>
                    <Checkbox checked={sel.has(p._id)} onCheckedChange={() => sel.toggle(p._id)} aria-label={`انتخاب ${p.title}`} />
                  </Td>
                  <Td primary>
                    <div className="flex items-center gap-3">
                      {p.images?.[0] ? (
                        <img src={p.images[0]} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" loading="lazy" />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-muted"><ImageOff className="h-4 w-4 text-muted-foreground" /></div>
                      )}
                      <div className="min-w-0">
                        <div className="max-w-60 truncate font-semibold">{p.title}</div>
                        <Mono className="block max-w-60 truncate text-right text-muted-foreground">/{p.slug}</Mono>
                      </div>
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap text-sm">{typeof p.categoryId === "object" ? p.categoryId.title : "—"}</Td>
                  <Td className="whitespace-nowrap font-semibold">{formatPrice(p.price)}</Td>
                  <Td>{p.stock > 0 ? <Pill tone="success">{formatNumber(p.stock)} عدد</Pill> : <Pill tone="danger">ناموجود</Pill>}</Td>
                  <Td className="max-w-48">
                    <CellRow className="gap-1">
                      {p.tags.slice(0, 3).map((t) => (
                        <span key={t} className="rounded-full bg-accent px-2 py-0.5 text-[11px] text-accent-foreground">{t}</span>
                      ))}
                      {p.tags.length === 0 && <span className="text-muted-foreground">—</span>}
                    </CellRow>
                  </Td>
                  <Td className="whitespace-nowrap text-xs">{formatNumber(p.viewCount ?? 0)} / {formatNumber(p.purchaseCount ?? 0)}</Td>
                  <Td className="whitespace-nowrap text-xs">
                    <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-gold text-gold" /> {formatNumber(p.averageRating ?? 0)}</span>
                    <span className="text-muted-foreground"> ({formatNumber(p.reviewCount ?? 0)})</span>
                  </Td>
                  <Td className="whitespace-nowrap text-xs">{formatDate(p.createdAt)}</Td>
                  <Td>
                    <RowActions>
                      <Button size="icon" variant="ghost" className="h-9 w-9" onClick={() => setForm({ open: true, product: p })} aria-label="ویرایش"><Pencil /></Button>
                      <Button size="icon" variant="soft-danger" className="h-9 w-9" onClick={() => setDel(p)} aria-label="حذف"><Trash2 /></Button>
                    </RowActions>
                  </Td>
                </TableRow>
              ))
            )}
          </TableBody>
        </DesktopTable>
        <AdminPagination pagination={q.data?.pagination} limit={f.limit} onPageChange={f.setPage} onLimitChange={f.setLimit} />
      </Panel>

      <ProductFormDialog open={form.open} product={form.product} onClose={() => setForm({ open: false, product: null })} />
      <BulkCreateModal<{ title: string; description: string; price: string; stock: string; categoryId: string; tags: string }>
        open={bulkCreate}
        onOpenChange={setBulkCreate}
        title="ایجاد گروهی محصولات"
        description="برای محصولاتی که دسته آن‌ها ویژگی اجباری دارد، از تب JSON و فیلد options استفاده کنید."
        endpoint="/api/products/bulk"
        emptyRow={() => ({ title: "", description: "", price: "", stock: "0", categoryId: "", tags: "" })}
        toPayload={(r) => ({
          title: r.title.trim(),
          description: r.description.trim(),
          price: parseNum(r.price) ?? 0,
          stock: parseNum(r.stock) ?? 0,
          categoryId: r.categoryId,
          tags: r.tags.split(/[,،]/).map((s) => s.trim()).filter(Boolean),
        })}
        jsonExample={JSON.stringify(
          [
            { title: "گلدان سرامیکی کوچک", description: "گلدان دست‌ساز مناسب میز کار", price: 450000, stock: 20, categoryId: "<categoryId>", tags: ["هنری"], images: ["https://picsum.photos/seed/vase/600/600"], options: {} },
          ],
          null,
          2,
        )}
        columns={[
          { key: "title", label: "عنوان *", render: (r, set) => <Input value={r.title} onChange={(e) => set({ title: e.target.value })} className="h-8" /> },
          { key: "description", label: "توضیحات *", render: (r, set) => <Input value={r.description} onChange={(e) => set({ description: e.target.value })} className="h-8" /> },
          { key: "price", label: "قیمت *", className: "w-28", render: (r, set) => <Input value={r.price} inputMode="numeric" onChange={(e) => set({ price: e.target.value })} className="h-8" /> },
          { key: "stock", label: "موجودی", className: "w-20", render: (r, set) => <Input value={r.stock} inputMode="numeric" onChange={(e) => set({ stock: e.target.value })} className="h-8" /> },
          { key: "categoryId", label: "دسته *", className: "w-44", render: (r, set) => <SelectField value={r.categoryId} allLabel={false} placeholder="انتخاب" onChange={(v) => set({ categoryId: v })} options={cats.options} className="h-8" /> },
          { key: "tags", label: "برچسب‌ها", className: "w-32", render: (r, set) => <Input value={r.tags} placeholder="با کاما" onChange={(e) => set({ tags: e.target.value })} className="h-8" /> },
        ]}
      />
      <BulkDeleteModal open={!!bulkTarget} onOpenChange={(v) => !v && setBulkTarget(null)} endpoint="/api/products/bulk" target={bulkTarget} title="حذف گروهی محصولات" onCompleted={() => sel.clear()} />
      <ConfirmDialog
        open={!!del}
        onOpenChange={(v) => !v && setDel(null)}
        title="حذف محصول"
        description={del ? `محصول «${del.title}» به همراه نظرات و تعاملات مرتبط حذف می‌شود.` : undefined}
        confirmLabel="حذف"
        loading={deleting}
        onConfirm={doDelete}
      />
    </div>
  );
}

interface FormState {
  title: string;
  description: string;
  price: string;
  stock: string;
  categoryId: string;
  images: string[];
  tags: string[];
  metaTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  options: Record<string, unknown>;
}

const EMPTY: FormState = { title: "", description: "", price: "", stock: "0", categoryId: "", images: [], tags: [], metaTitle: "", metaDescription: "", canonicalUrl: "", options: {} };

function ProductFormDialog({ open, product, onClose }: { open: boolean; product: Product | null; onClose: () => void }) {
  const cats = useAllCategories();
  const invalidate = useInvalidateAdmin();
  const editing = !!product;
  const [v, setV] = useState<FormState>(EMPTY);
  const [tab, setTab] = useState("basic");
  const [imgDraft, setImgDraft] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) {
        if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) {
          toastError(new Error(`«${f.name}»: فقط JPG، PNG، WEBP و GIF مجاز است`));
          continue;
        }
        if (f.size > 5 * 1024 * 1024) {
          toastError(new Error(`«${f.name}»: حجم فایل بیشتر از ۵ مگابایت است`));
          continue;
        }
        try {
          const url = await uploadImage(f);
          setV((s) => (s.images.includes(url) ? s : { ...s, images: [...s.images, url] }));
        } catch (e) {
          toastError(e);
        }
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    setTab("basic");
    setV(
      product
        ? {
            title: product.title,
            description: product.description,
            price: String(product.price),
            stock: String(product.stock),
            categoryId: refId(product.categoryId),
            images: product.images ?? [],
            tags: product.tags ?? [],
            metaTitle: product.metaTitle ?? "",
            metaDescription: product.metaDescription ?? "",
            canonicalUrl: product.canonicalUrl ?? "",
            options: { ...(product.options ?? {}) },
          }
        : EMPTY,
    );
  }, [open, product]);

  // Fetch effective option definitions whenever the category changes.
  const defsQ = useAdminQuery<CategoryOption[] | { options: CategoryOption[] }>(open && v.categoryId ? `/api/options/category/${v.categoryId}` : null);
  const raw = defsQ.data?.data;
  const defs = useMemo(() => (Array.isArray(raw) ? raw : (raw?.options ?? [])), [raw]);

  const set = <K extends keyof FormState>(k: K, val: FormState[K]) => setV((s) => ({ ...s, [k]: val }));
  const setOpt = (key: string, val: unknown) => setV((s) => ({ ...s, options: { ...s.options, [key]: val } }));

  const price = parseNum(v.price);
  const stock = parseNum(v.stock);
  const local: string[] = [];
  if (v.title && (v.title.trim().length < 3 || v.title.length > 100)) local.push("عنوان باید بین ۳ تا ۱۰۰ کاراکتر باشد");
  if (v.description && v.description.trim().length < 10) local.push("توضیحات باید حداقل ۱۰ کاراکتر باشد");
  if (v.price && (price === null || price < 0 || !Number.isInteger(price))) local.push("قیمت باید عدد صحیح نامنفی باشد");
  if (stock === null || stock < 0 || !Number.isInteger(stock)) local.push("موجودی باید عدد صحیح نامنفی باشد");
  for (const d of defs) {
    const val = v.options[d.key];
    const empty = val === undefined || val === "" || val === null || (Array.isArray(val) && val.length === 0);
    if (d.required && empty) local.push(`ویژگی «${d.title}» الزامی است`);
    if (d.type === "number" && !empty) {
      const n = Number(val);
      if (d.min != null && n < d.min) local.push(`«${d.title}» نباید کمتر از ${formatNumber(d.min)} باشد`);
      if (d.max != null && n > d.max) local.push(`«${d.title}» نباید بیشتر از ${formatNumber(d.max)} باشد`);
    }
  }

  function buildOptions() {
    const out: Record<string, unknown> = {};
    for (const d of defs) {
      const val = v.options[d.key];
      if (val === undefined || val === "" || val === null || (Array.isArray(val) && val.length === 0)) continue;
      if (d.type === "number") {
        const n = parseNum(String(val));
        if (n !== null) out[d.key] = n;
      } else if (d.type === "boolean") out[d.key] = val === true || val === "true";
      else out[d.key] = val;
    }
    return out;
  }

  async function save() {
    setErrors([]);
    // Strict payload — only fields the backend accepts.
    const payload: Record<string, unknown> = {
      title: v.title.trim(),
      description: v.description.trim(),
      price: price ?? 0,
      stock: stock ?? 0,
      categoryId: v.categoryId,
      images: v.images,
      tags: v.tags,
      options: buildOptions(),
    };
    // Empty SEO fields are filled automatically from the title / description.
    const seo = resolveSeo(v);
    if (seo.metaTitle) payload.metaTitle = seo.metaTitle;
    if (seo.metaDescription) payload.metaDescription = seo.metaDescription;
    if (v.canonicalUrl) payload.canonicalUrl = v.canonicalUrl;
    setSaving(true);
    try {
      const res = editing ? await api.put(`/api/products/${product!._id}`, payload) : await api.post("/api/products", payload);
      toastSuccess(res.message || "محصول ذخیره شد");
      await invalidate();
      onClose();
    } catch (e) {
      setErrors(errorMessages(e));
    } finally {
      setSaving(false);
    }
  }

  const categoryChanged = editing && v.categoryId !== refId(product?.categoryId);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{editing ? `ویرایش «${product?.title}»` : "ایجاد محصول جدید"}</DialogTitle>
          <DialogDescription>فیلدهای ویژگی بر اساس دسته انتخابی (همراه با ارث‌بری) ساخته می‌شوند.</DialogDescription>
        </DialogHeader>

        {editing && product && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border bg-muted/40 px-3 py-2 text-sm">
            <div className="flex min-w-0 items-center gap-2" title="اسلاگ را سیستم به‌صورت خودکار از عنوان محصول می‌سازد؛ نیازی به ویرایش آن نیست.">
              <span className="shrink-0 text-muted-foreground">آدرس صفحه:</span>
              <Mono className="block min-w-0 truncate">/{product.slug}</Mono>
              <button
                type="button"
                aria-label="کپی آدرس"
                className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                onClick={() => {
                  navigator.clipboard?.writeText(`/${product.slug}`).then(() => toastSuccess("آدرس کپی شد"));
                }}
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span>تعداد بازدید: <b className="font-bold text-foreground">{formatNumber(product.viewCount ?? 0)}</b></span>
              <span>تعداد فروش: <b className="font-bold text-foreground">{formatNumber(product.purchaseCount ?? 0)}</b></span>
            </div>
            {product.previousSlugs?.length ? (
              <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                <span className="shrink-0">اسلاگ‌های قبلی:</span>
                <Mono className="block min-w-0 truncate">{product.previousSlugs.join("، ")}</Mono>
              </div>
            ) : null}
          </div>
        )}

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl p-1">
            <TabsTrigger value="basic">اطلاعات پایه</TabsTrigger>
            <TabsTrigger value="options">ویژگی‌ها {defs.length > 0 && `(${formatNumber(defs.length)})`}</TabsTrigger>
            <TabsTrigger value="media">تصاویر و برچسب‌ها</TabsTrigger>
            <TabsTrigger value="seo">سئو</TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="grid gap-4 sm:grid-cols-2">
            <Field label="عنوان" required counter={{ value: v.title.length, max: 100 }} className="sm:col-span-2">
              <Input value={v.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field label="توضیحات" required hint="حداقل ۱۰ کاراکتر" className="sm:col-span-2">
              <Textarea value={v.description} rows={4} onChange={(e) => set("description", e.target.value)} />
            </Field>
            <Field label="قیمت (تومان)" required hint={price ? formatPrice(price) : undefined}>
              <NumberInput value={v.price} onChange={(x) => set("price", x)} />
            </Field>
            <Field label="موجودی انبار">
              <NumberInput value={v.stock} onChange={(x) => set("stock", x)} />
            </Field>
            <Field label="دسته‌بندی" required className="sm:col-span-2" hint={categoryChanged ? "با تغییر دسته، ویژگی‌ها مطابق دسته جدید اعتبارسنجی و ارسال می‌شوند." : undefined}>
              <SelectField value={v.categoryId} allLabel={false} placeholder="انتخاب دسته" onChange={(x) => set("categoryId", x)} options={cats.options} />
            </Field>
          </TabsContent>

          <TabsContent value="options">
            {!v.categoryId ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">ابتدا دسته‌بندی محصول را انتخاب کنید.</p>
            ) : defsQ.isPending ? (
              <div className="flex justify-center py-8"><Spinner /></div>
            ) : defs.length === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">برای این دسته ویژگی‌ای تعریف نشده است.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {defs.map((d) => (
                  <Field
                    key={d.key}
                    required={d.required}
                    label={
                      <span className="flex flex-wrap items-center gap-1.5">
                        {d.title}
                        {d.unit && <ToneBadge tone="navy" className="px-1.5 py-0 text-[10px]">{d.unit}</ToneBadge>}
                        {d.inherited && <ToneBadge tone="info" className="px-1.5 py-0 text-[10px]">ارث‌بری از دسته والد</ToneBadge>}
                        {d.guide && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />
                            </TooltipTrigger>
                            <TooltipContent className="max-w-64">{d.guide}</TooltipContent>
                          </Tooltip>
                        )}
                      </span>
                    }
                    hint={d.type === "number" && (d.min != null || d.max != null) ? `بازه مجاز: ${formatNumber(d.min ?? "—")} تا ${formatNumber(d.max ?? "—")}` : undefined}
                  >
                    <OptionControl def={d} value={v.options[d.key]} onChange={(x) => setOpt(d.key, x)} />
                  </Field>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="media" className="space-y-4">
            <Field label="تصاویر" hint="تصویر اول، تصویر اصلی محصول است. هر فایل حداکثر ۵ مگابایت (JPG، PNG، WEBP، GIF).">
              <div className="space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(e) => void onFiles(e.target.files)}
                />
                <Button type="button" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                  {uploading ? <Spinner /> : <Upload />} انتخاب تصویر از کامپیوتر یا گوشی
                </Button>
                <div className="flex gap-2">
                  <Input value={imgDraft} dir="ltr" placeholder="یا آدرس تصویر: https://…" onChange={(e) => setImgDraft(e.target.value)} />
                  <Button
                    variant="outline"
                    onClick={() => {
                      const u = imgDraft.trim();
                      if (!/^https?:\/\/\S+$/i.test(u)) {
                        toastError(new Error("آدرس تصویر معتبر نیست"));
                        return;
                      }
                      if (!v.images.includes(u)) set("images", [...v.images, u]);
                      setImgDraft("");
                    }}
                  >
                    <Plus /> افزودن
                  </Button>
                </div>
              </div>
            </Field>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {v.images.map((u, i) => (
                <div key={u} className="group relative overflow-hidden rounded-lg border">
                  <img src={u} alt="" className="aspect-square w-full object-cover" />
                  {i === 0 && <span className="absolute start-1 top-1 rounded bg-gold px-1.5 text-[10px] font-bold text-primary-foreground">اصلی</span>}
                  <button onClick={() => set("images", v.images.filter((x) => x !== u))} className="absolute end-1 top-1 rounded-full bg-card/90 p-1 text-danger opacity-0 transition group-hover:opacity-100" aria-label="حذف تصویر">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {v.images.length === 0 && <p className="col-span-full text-xs text-muted-foreground">تصویری اضافه نشده است.</p>}
            </div>
            <Field label="برچسب‌ها">
              <TagInput value={v.tags} onChange={(t) => set("tags", t)} />
            </Field>
          </TabsContent>

          <TabsContent value="seo" className="grid gap-4">
            <SeoFields
              title={v.title}
              description={v.description}
              metaTitle={v.metaTitle}
              metaDescription={v.metaDescription}
              onChange={(patch) => setV((s) => ({ ...s, ...patch }))}
            />
            <Field label="آدرس Canonical (پیشرفته)" hint="معمولاً نیازی به پر کردن نیست؛ فقط اگر می‌دانید لازم است وارد کنید.">
              <Input value={v.canonicalUrl} dir="ltr" placeholder="https://shop.example.ir/products/…" onChange={(e) => set("canonicalUrl", e.target.value)} />
            </Field>
          </TabsContent>
        </Tabs>

        {(errors.length > 0 || local.length > 0) && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger-strong">
            <ErrorBullets messages={[...local, ...errors]} />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>انصراف</Button>
          <Button
            variant="gold"
            onClick={save}
            disabled={saving || local.length > 0 || !v.title.trim() || !v.description.trim() || !v.price || !v.categoryId || v.metaTitle.length > 60 || v.metaDescription.length > 160}
          >
            {saving && <Spinner />}
            {editing ? "ذخیره تغییرات" : "ایجاد محصول"}
          </Button>
        </DialogFooter>
        {local.length > 0 && tab !== "options" && defs.some((d) => d.required) && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground"><Info className="h-3.5 w-3.5" /> ویژگی‌های اجباری را در تب «ویژگی‌ها» تکمیل کنید.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function OptionControl({ def, value, onChange }: { def: CategoryOption; value: unknown; onChange: (v: unknown) => void }) {
  if (def.type === "number")
    return (
      <Input
        type="number"
        min={def.min ?? undefined}
        max={def.max ?? undefined}
        value={value === undefined || value === null ? "" : String(value)}
        onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
      />
    );
  if (def.type === "boolean")
    return (
      <div className="flex h-11 items-center gap-2 rounded-xl border bg-card px-3.5">
        <Switch checked={value === true || value === "true"} onCheckedChange={(c) => onChange(c)} />
        <span className="text-sm">{value === true || value === "true" ? "بله" : value === false || value === "false" ? "خیر" : "تعیین نشده"}</span>
      </div>
    );
  if (def.type === "select")
    return <SelectField value={(value as string) ?? ""} allLabel="— انتخاب نشده —" onChange={(x) => onChange(x || undefined)} options={(def.values ?? []).map((x) => ({ value: x, label: x }))} />;
  if (def.type === "multiselect") {
    const arr = Array.isArray(value) ? (value as string[]) : [];
    return (
      <div className="flex flex-wrap gap-1.5">
        {(def.values ?? []).map((x) => {
          const on = arr.includes(x);
          return (
            <button
              key={x}
              type="button"
              onClick={() => onChange(on ? arr.filter((y) => y !== x) : [...arr, x])}
              className={cn("rounded-full border px-2.5 py-1 text-xs transition", on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50")}
            >
              {x}
            </button>
          );
        })}
      </div>
    );
  }
  return <Input value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
}
