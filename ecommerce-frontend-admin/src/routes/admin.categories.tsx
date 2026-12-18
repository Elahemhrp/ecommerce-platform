import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, FolderTree, ImageOff, LayoutList, Network, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { CardActions, CardFields, CellRow, DataCard, DesktopTable, MobileList, MobileState, Pill, RowActions, Td, Th } from "@/components/admin/DataTable";
import { BulkDeleteModal } from "@/components/admin/BulkDeleteModal";
import { BulkCreateModal } from "@/components/admin/BulkCreateModal";
import { BulkBar } from "@/components/admin/BulkBar";
import { ConfirmDialog, Mono, PageHeader, Panel, Spinner, TableEmpty, TableLoading } from "@/components/admin/common";
import { DateRangeField, Field, FilterCard, NumberInput, SearchInput, SelectField, SwitchField } from "@/components/admin/fields";
import { SeoFields } from "@/components/admin/SeoFields";
import { resolveSeo } from "@/lib/admin/seo";
import { useAdminQuery, useAllCategories, useFilters, useInvalidateAdmin, useSelection, useValidParams } from "@/components/admin/hooks";
import { ActiveBadge, ToneBadge } from "@/components/admin/StatusBadge";
import { ErrorBullets, toastError, toastSuccess } from "@/components/admin/notify";
import { api, errorMessages, uploadImage } from "@/lib/admin/api";
import type { BulkTarget } from "@/lib/admin/bulk";
import { formatDate, formatNumber, parseNum } from "@/lib/admin/format";
import { countActiveFilters, validateRanges } from "@/lib/admin/query";
import type { Category } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/categories")({
  head: () => ({
    meta: [
      { title: "مدیریت دسته‌بندی‌ها | پنل فروشگاه" },
      { name: "description", content: "ساختار درختی، ایجاد گروهی و حذف امن دسته‌بندی‌های فروشگاه." },
      { property: "og:title", content: "مدیریت دسته‌بندی‌ها | پنل فروشگاه" },
      { property: "og:description", content: "ساختار درختی، ایجاد گروهی و حذف امن دسته‌بندی‌های فروشگاه." },
    ],
  }),
  component: CategoriesPage,
});

const INITIAL = { search: "", parent: "", isActive: "", createdFrom: "", createdTo: "", sort: "order" };

function CategoriesPage() {
  const f = useFilters(INITIAL);
  const all = useAllCategories();
  const sel = useSelection<string>();
  const invalidate = useInvalidateAdmin();
  const [view, setView] = useState<"table" | "tree">("table");
  const errors = validateRanges([{ kind: "date", from: f.filters.createdFrom, to: f.filters.createdTo, label: "تاریخ ایجاد" }]);
  const params = useValidParams({ ...f.filters, page: f.page, limit: f.limit }, errors);
  const q = useAdminQuery<Category[]>("/api/categories/admin/all", params);
  const rows = q.data?.data ?? [];
  const [form, setForm] = useState<{ open: boolean; cat: Category | null }>({ open: false, cat: null });
  const [bulkCreate, setBulkCreate] = useState(false);
  const [bulkTarget, setBulkTarget] = useState<BulkTarget | null>(null);
  const [del, setDel] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function doDelete() {
    if (!del) return;
    setDeleting(true);
    try {
      await api.del(`/api/categories/${del._id}`);
      toastSuccess(`دسته «${del.title}» حذف شد`);
      sel.setPage([del._id], false);
      await invalidate();
      setDel(null);
    } catch (e) {
      toastError(e, "حذف دسته‌بندی ممکن نیست");
    } finally {
      setDeleting(false);
    }
  }

  const pageIds = rows.map((r) => r._id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => sel.has(id));

  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader
        title="مدیریت دسته‌بندی‌ها"
        description="ساختار سلسله‌مراتبی دسته‌ها، سئو و ترتیب نمایش"
        icon={<FolderTree className="h-5 w-5" />}
        actions={
          <>
            <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as "table" | "tree")} className="rounded-lg border bg-card p-0.5">
              <ToggleGroupItem value="table" className="h-8 gap-1 px-2 text-xs" aria-label="نمای جدولی">
                <LayoutList className="h-4 w-4" /> جدول
              </ToggleGroupItem>
              <ToggleGroupItem value="tree" className="h-8 gap-1 px-2 text-xs" aria-label="نمای درختی">
                <Network className="h-4 w-4" /> درخت
              </ToggleGroupItem>
            </ToggleGroup>
            <Button variant="outline" onClick={() => setBulkCreate(true)}>
              <Upload /> ایجاد گروهی
            </Button>
            <Button variant="gold" onClick={() => setForm({ open: true, cat: null })}>
              <Plus /> دسته جدید
            </Button>
          </>
        }
      />

      {view === "tree" ? (
        <CategoryTree onEdit={(c) => setForm({ open: true, cat: c })} />
      ) : (
        <>
          <FilterCard
            activeCount={countActiveFilters(f.filters, ["sort"])}
            onReset={f.reset}
            errors={errors}
            search={<SearchInput value={f.filters.search} onChange={(v) => f.set("search", v)} placeholder="جستجو در عنوان دسته…" />}
            extra={
              <SelectField
                className="w-36"
                allLabel={false}
                value={f.filters.sort}
                onChange={(v) => f.set("sort", v)}
                options={[
                  { value: "order", label: "ترتیب نمایش" },
                  { value: "newest", label: "جدیدترین" },
                  { value: "oldest", label: "قدیمی‌ترین" },
                  { value: "title", label: "عنوان" },
                ]}
              />
            }
          >
            <Field label="سطح / والد">
              <SelectField value={f.filters.parent} onChange={(v) => f.set("parent", v)} options={[{ value: "root", label: "فقط دسته‌های مادر سطح اول" }, ...all.options.map((o) => ({ value: o.value, label: `زیردسته‌های ${o.label}` }))]} />
            </Field>
            <Field label="وضعیت">
              <SelectField value={f.filters.isActive} onChange={(v) => f.set("isActive", v)} options={[{ value: "true", label: "فعال" }, { value: "false", label: "غیرفعال" }]} />
            </Field>
            <DateRangeField label="تاریخ ایجاد" from={f.filters.createdFrom} to={f.filters.createdTo} onChange={(a, b) => f.patch({ createdFrom: a, createdTo: b })} />
          </FilterCard>

          <BulkBar
            count={sel.count}
            onClear={sel.clear}
            onDeleteSelected={() => setBulkTarget({ ids: sel.ids })}
            onDeleteAll={() => setBulkTarget({ all: true })}
            allLabel="حذف همه دسته‌ها"
          />

          <Panel className="rounded-2xl">
            {/* ── Mobile: data cards ── */}
            <MobileList>
              <MobileState loading={q.isPending} error={q.error} empty={rows.length === 0} onRetry={() => q.refetch()}>
                {rows.map((c) => (
                  <DataCard
                    key={c._id}
                    selected={sel.has(c._id)}
                    checkbox={<Checkbox className="mt-1.5" checked={sel.has(c._id)} onCheckedChange={() => sel.toggle(c._id)} aria-label={`انتخاب ${c.title}`} />}
                    thumb={
                      c.image ? (
                        <img src={c.image} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" loading="lazy" />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"><ImageOff className="h-4 w-4" /></div>
                      )
                    }
                    title={c.title}
                    subtitle={<Mono className="block truncate">/{c.slug}</Mono>}
                    badge={<ActiveBadge active={c.isActive} />}
                    footer={
                      <CardActions>
                        <Button variant="outline" onClick={() => setForm({ open: true, cat: c })}><Pencil /> ویرایش</Button>
                        <Button variant="soft-danger" onClick={() => setDel(c)}><Trash2 /> حذف</Button>
                      </CardActions>
                    }
                  >
                    <CardFields
                      items={[
                        { label: "والد", value: c.parent && typeof c.parent === "object" ? c.parent.title : <Pill tone="navy">ریشه</Pill> },
                        { label: "ترتیب نمایش", value: formatNumber(c.order) },
                        { label: "زیردسته", value: formatNumber(c.childrenCount ?? 0) },
                        { label: "محصول", value: formatNumber(c.productCount ?? 0) },
                        { label: "تاریخ ایجاد", value: <span className="text-xs">{formatDate(c.createdAt)}</span>, wide: true },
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
                    <Checkbox checked={allOnPage} onCheckedChange={(v) => sel.setPage(pageIds, Boolean(v))} aria-label="انتخاب همه" />
                  </Th>
                  <Th primary>دسته</Th>
                  <Th>والد</Th>
                  <Th>ترتیب</Th>
                  <Th>زیردسته</Th>
                  <Th>محصول</Th>
                  <Th>وضعیت</Th>
                  <Th>ایجاد</Th>
                  <Th>عملیات</Th>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.isPending ? (
                  <TableLoading cols={9} />
                ) : q.error || rows.length === 0 ? (
                  <TableEmpty cols={9} error={q.error} onRetry={() => q.refetch()} />
                ) : (
                  rows.map((c) => (
                    <TableRow key={c._id} data-state={sel.has(c._id) ? "selected" : undefined}>
                      <Td>
                        <Checkbox checked={sel.has(c._id)} onCheckedChange={() => sel.toggle(c._id)} aria-label={`انتخاب ${c.title}`} />
                      </Td>
                      <Td primary>
                        <div className="flex items-center gap-3">
                          {c.image ? (
                            <img src={c.image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" loading="lazy" />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                              <ImageOff className="h-4 w-4" />
                            </div>
                          )}
                          <div>
                            <div className="whitespace-nowrap font-semibold">{c.title}</div>
                            <Mono className="block text-right text-muted-foreground">/{c.slug}</Mono>
                          </div>
                        </div>
                      </Td>
                      <Td className="whitespace-nowrap text-sm">
                        {c.parent && typeof c.parent === "object" ? c.parent.title : <Pill tone="navy">ریشه</Pill>}
                      </Td>
                      <Td>{formatNumber(c.order)}</Td>
                      <Td>{formatNumber(c.childrenCount ?? 0)}</Td>
                      <Td>{formatNumber(c.productCount ?? 0)}</Td>
                      <Td><ActiveBadge active={c.isActive} /></Td>
                      <Td className="whitespace-nowrap text-xs">{formatDate(c.createdAt)}</Td>
                      <Td>
                        <RowActions>
                          <Button size="icon" variant="ghost" className="h-9 w-9" onClick={() => setForm({ open: true, cat: c })} aria-label="ویرایش">
                            <Pencil />
                          </Button>
                          <Button size="icon" variant="soft-danger" className="h-9 w-9" onClick={() => setDel(c)} aria-label="حذف">
                            <Trash2 />
                          </Button>
                        </RowActions>
                      </Td>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </DesktopTable>
            <AdminPagination pagination={q.data?.pagination} limit={f.limit} onPageChange={f.setPage} onLimitChange={f.setLimit} />
          </Panel>
        </>
      )}

      <CategoryFormDialog open={form.open} category={form.cat} onClose={() => setForm({ open: false, cat: null })} />
      <BulkCreateModal<{ title: string; parent: string; order: string; description: string }>
        open={bulkCreate}
        onOpenChange={setBulkCreate}
        title="ایجاد گروهی دسته‌بندی‌ها"
        endpoint="/api/categories/bulk"
        emptyRow={() => ({ title: "", parent: "", order: "0", description: "" })}
        toPayload={(r) => ({
          title: r.title.trim(),
          parent: r.parent || null,
          order: parseNum(r.order) ?? 0,
          ...(r.description.trim() ? { description: r.description.trim() } : {}),
        })}
        jsonExample={JSON.stringify([{ title: "تبلت", parent: null, order: 5 }, { title: "لوازم جانبی موبایل", parent: null, order: 6, description: "قاب، گلس و شارژر" }], null, 2)}
        columns={[
          { key: "title", label: "عنوان *", render: (r, set) => <Input value={r.title} onChange={(e) => set({ title: e.target.value })} className="h-8" /> },
          {
            key: "parent",
            label: "والد",
            className: "w-56",
            render: (r, set) => <SelectField value={r.parent} onChange={(v) => set({ parent: v })} allLabel="— ریشه —" options={all.options} className="h-8" />,
          },
          { key: "order", label: "ترتیب", className: "w-20", render: (r, set) => <Input value={r.order} inputMode="numeric" onChange={(e) => set({ order: e.target.value })} className="h-8" /> },
          { key: "description", label: "توضیحات", render: (r, set) => <Input value={r.description} onChange={(e) => set({ description: e.target.value })} className="h-8" /> },
        ]}
      />
      <BulkDeleteModal
        open={!!bulkTarget}
        onOpenChange={(v) => !v && setBulkTarget(null)}
        endpoint="/api/categories/bulk"
        target={bulkTarget}
        title="حذف گروهی دسته‌بندی‌ها"
        onCompleted={() => sel.clear()}
      />
      <ConfirmDialog
        open={!!del}
        onOpenChange={(v) => !v && setDel(null)}
        title="حذف دسته‌بندی"
        description={del ? `دسته «${del.title}» حذف شود؟ دسته‌های دارای محصول یا زیردسته قابل حذف نیستند.` : undefined}
        confirmLabel="حذف"
        loading={deleting}
        onConfirm={doDelete}
      />
    </div>
  );
}

function CategoryFormDialog({ open, category, onClose }: { open: boolean; category: Category | null; onClose: () => void }) {
  const all = useAllCategories();
  const invalidate = useInvalidateAdmin();
  const editing = !!category;
  const empty = { title: "", parent: "", description: "", image: "", order: "0", isActive: true, metaTitle: "", metaDescription: "" };
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const onFile = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) {
      toastError(new Error(`«${f.name}»: فقط JPG، PNG، WEBP و GIF مجاز است`));
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      toastError(new Error(`«${f.name}»: حجم فایل بیشتر از ۵ مگابایت است`));
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImage(f, "category");
      setV((s) => ({ ...s, image: url }));
    } catch (e) {
      toastError(e);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    setV(
      category
        ? {
            title: category.title,
            parent: (category.parent && typeof category.parent === "object" ? category.parent._id : (category.parent as string)) ?? "",
            description: category.description ?? "",
            image: category.image ?? "",
            order: String(category.order ?? 0),
            isActive: category.isActive,
            metaTitle: category.metaTitle ?? "",
            metaDescription: category.metaDescription ?? "",
          }
        : empty,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, category]);

  // In edit mode, exclude the category itself and its descendants (prevents loops).
  const blocked = category ? new Set([category._id, ...all.descendantsOf(category._id)]) : new Set<string>();
  const parentOptions = all.options.filter((o) => !blocked.has(o.value));
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));

  const local: string[] = [];
  if (v.title.trim().length > 0 && (v.title.trim().length < 2 || v.title.trim().length > 100)) local.push("عنوان باید بین ۲ تا ۱۰۰ کاراکتر باشد");
  const order = parseNum(v.order);
  if (order === null || order < 0 || !Number.isInteger(order)) local.push("ترتیب باید عدد صحیح نامنفی باشد");

  async function save() {
    setErrors([]);
    const payload: Record<string, unknown> = {
      title: v.title.trim(),
      parent: v.parent || null,
      description: v.description,
      image: v.image.trim() || null,
      order: order ?? 0,
      // Empty SEO fields are filled automatically from the title / description.
      ...resolveSeo(v),
    };
    if (editing) payload.isActive = v.isActive;
    setSaving(true);
    try {
      const res = editing ? await api.put(`/api/categories/${category!._id}`, payload) : await api.post("/api/categories", payload);
      toastSuccess(res.message || (editing ? "دسته‌بندی بروزرسانی شد" : "دسته‌بندی ایجاد شد"));
      await invalidate();
      onClose();
    } catch (e) {
      setErrors(errorMessages(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? `ویرایش دسته «${category?.title}»` : "ایجاد دسته‌بندی جدید"}</DialogTitle>
          <DialogDescription>{editing ? <Mono>{category?._id}</Mono> : "دسته بدون والد، در سطح ریشه ایجاد می‌شود."}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="عنوان" required counter={{ value: v.title.length, max: 100 }} className="sm:col-span-2">
            <Input value={v.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label="دسته والد" hint={editing ? "خود دسته و زیرمجموعه‌هایش برای جلوگیری از حلقه حذف شده‌اند." : undefined}>
            <SelectField value={v.parent} onChange={(x) => set("parent", x)} allLabel="— ریشه (بدون والد) —" options={parentOptions} />
          </Field>
          <Field label="ترتیب نمایش">
            <NumberInput value={v.order} onChange={(x) => set("order", x)} />
          </Field>
          <Field label="توضیحات" counter={{ value: v.description.length, max: 1000 }} className="sm:col-span-2">
            <Textarea value={v.description} onChange={(e) => set("description", e.target.value)} rows={3} />
          </Field>
          <Field label="تصویر دسته" hint="از کامپیوتر یا گوشی انتخاب کنید یا آدرس تصویر را بدهید. حداکثر ۵ مگابایت (JPG، PNG، WEBP، GIF). برای حذف تصویر، آن را پاک کنید." className="sm:col-span-2">
            <div className="space-y-2">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => void onFile(e.target.files)} />
              <Button type="button" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? <Spinner /> : <Upload />} انتخاب تصویر از کامپیوتر یا گوشی
              </Button>
              <div className="flex gap-2">
                <Input value={v.image} onChange={(e) => set("image", e.target.value)} dir="ltr" placeholder="یا آدرس تصویر: https://…" />
              </div>
              {v.image && (
                <div className="group relative inline-block overflow-hidden rounded-lg border">
                  <img src={v.image} alt="" className="h-24 w-24 object-cover" />
                  <button
                    type="button"
                    onClick={() => set("image", "")}
                    className="absolute end-1 top-1 rounded-full bg-card/90 p-1 text-danger"
                    aria-label="حذف تصویر"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          </Field>
          <SeoFields
            collapsible
            className="sm:col-span-2"
            title={v.title}
            description={v.description}
            metaTitle={v.metaTitle}
            metaDescription={v.metaDescription}
            onChange={(patch) => setV((s) => ({ ...s, ...patch }))}
          />
          {editing && (
            <div className="sm:col-span-2">
              <SwitchField label="دسته فعال است" hint="دسته‌های غیرفعال در فروشگاه نمایش داده نمی‌شوند" checked={v.isActive} onChange={(x) => set("isActive", x)} />
            </div>
          )}
        </div>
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
            disabled={saving || uploading || local.length > 0 || v.title.trim().length < 2 || v.metaTitle.length > 60 || v.metaDescription.length > 160 || v.description.length > 1000}
          >
            {saving && <Spinner />}
            {editing ? "ذخیره تغییرات" : "ایجاد دسته"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CategoryTree({ onEdit }: { onEdit: (c: Category) => void }) {
  const q = useAdminQuery<Category[]>("/api/categories");
  const roots = q.data?.data ?? [];
  return (
    <Panel className="p-3">
      <p className="mb-3 px-2 text-xs text-muted-foreground">نمای درختی دسته‌های فعال فروشگاه — برای باز کردن هر شاخه روی آن بزنید.</p>
      {q.isPending ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : roots.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">دسته‌ای یافت نشد</p>
      ) : (
        <ul className="space-y-1">
          {roots.map((c) => (
            <TreeNode key={c._id} cat={c} level={0} onEdit={onEdit} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function TreeNode({ cat, level, onEdit }: { cat: Category; level: number; onEdit: (c: Category) => void }) {
  const [open, setOpen] = useState(false);
  const nested = Array.isArray(cat.children) ? cat.children : null;
  const canExpand = nested ? nested.length > 0 : (cat.childrenCount ?? 1) > 0;
  const q = useAdminQuery<Category[]>(open && !nested ? `/api/categories/${cat._id}/children` : null);
  const children = nested ?? q.data?.data ?? [];
  return (
    <li>
      <div className={cn("group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted", level === 0 && "bg-muted/40")} style={{ paddingInlineStart: `${level * 20 + 8}px` }}>
        <button
          className={cn("flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-transform", open && "-rotate-90", !canExpand && "invisible")}
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? "بستن" : "باز کردن"}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <FolderTree className={cn("h-4 w-4", level === 0 ? "text-primary" : "text-muted-foreground")} />
        <span className={cn("flex-1 text-sm", level === 0 && "font-bold")}>{cat.title}</span>
        {cat.productCount !== undefined && <span className="text-[11px] text-muted-foreground">{formatNumber(cat.productCount)} محصول</span>}
        <Button size="icon" variant="ghost" className="h-7 w-7 opacity-0 group-hover:opacity-100" onClick={() => onEdit(cat)} aria-label="ویرایش">
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </div>
      {open && (
        <ul className="mt-1 space-y-1">
          {!nested && q.isPending ? (
            <li className="py-1 text-xs text-muted-foreground" style={{ paddingInlineStart: `${(level + 1) * 20 + 40}px` }}>در حال بارگذاری…</li>
          ) : children.length === 0 ? (
            <li className="py-1 text-xs text-muted-foreground" style={{ paddingInlineStart: `${(level + 1) * 20 + 40}px` }}>زیردسته‌ای وجود ندارد</li>
          ) : (
            children.map((c) => <TreeNode key={c._id} cat={c} level={level + 1} onEdit={onEdit} />)
          )}
        </ul>
      )}
    </li>
  );
}
