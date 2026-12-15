import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, GitBranch, ListChecks, Lock, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { CardActions, CardFields, CellRow, DataCard, DesktopTable, MobileList, MobileState, Pill, RowActions, Td, Th } from "@/components/admin/DataTable";
import { BulkBar } from "@/components/admin/BulkBar";
import { BulkCreateModal } from "@/components/admin/BulkCreateModal";
import { BulkDeleteModal } from "@/components/admin/BulkDeleteModal";
import { ConfirmDialog, Mono, PageHeader, Panel, Spinner, TableEmpty, TableLoading } from "@/components/admin/common";
import { Field, FilterCard, NumberInput, SearchInput, SelectField, SwitchField, mapOptions } from "@/components/admin/fields";
import { TagInput } from "@/components/admin/TagInput";
import { useAdminQuery, useAllCategories, useFilters, useInvalidateAdmin, useSelection } from "@/components/admin/hooks";
import { ToneBadge } from "@/components/admin/StatusBadge";
import { ErrorBullets, toastError, toastSuccess } from "@/components/admin/notify";
import { api, errorMessages } from "@/lib/admin/api";
import type { BulkTarget } from "@/lib/admin/bulk";
import { formatNumber, parseNum, refId } from "@/lib/admin/format";
import { OPTION_TYPE } from "@/lib/admin/labels";
import { countActiveFilters } from "@/lib/admin/query";
import type { CategoryOption, OptionType } from "@/lib/admin/types";

export const Route = createFileRoute("/admin/options")({
  head: () => ({
    meta: [
      { title: "ویژگی‌های دسته‌بندی | پنل فروشگاه" },
      { name: "description", content: "تعریف ویژگی‌های پویا، مقادیر مجاز و ارث‌بری ویژگی‌ها بین دسته‌ها." },
      { property: "og:title", content: "ویژگی‌های دسته‌بندی | پنل فروشگاه" },
      { property: "og:description", content: "تعریف ویژگی‌های پویا، مقادیر مجاز و ارث‌بری ویژگی‌ها بین دسته‌ها." },
    ],
  }),
  component: OptionsPage,
});

const INITIAL = { search: "", category: "", type: "", required: "", isFilterable: "", sort: "newest" };
const TYPE_TONE: Record<string, "neutral" | "info" | "gold" | "success" | "warning"> = { string: "neutral", number: "info", boolean: "success", select: "gold", multiselect: "warning" };

function OptionsPage() {
  const f = useFilters(INITIAL);
  const cats = useAllCategories();
  const sel = useSelection<string>();
  const invalidate = useInvalidateAdmin();
  const q = useAdminQuery<CategoryOption[]>("/api/options", { ...f.filters, page: f.page, limit: f.limit });
  const rows = q.data?.data ?? [];
  const [form, setForm] = useState<{ open: boolean; opt: CategoryOption | null }>({ open: false, opt: null });
  const [bulkCreate, setBulkCreate] = useState(false);
  const [bulkTarget, setBulkTarget] = useState<BulkTarget | null>(null);
  const [preview, setPreview] = useState(false);
  const [del, setDel] = useState<CategoryOption | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function doDelete() {
    if (!del) return;
    setDeleting(true);
    try {
      await api.del(`/api/options/${del._id}`);
      toastSuccess(`ویژگی «${del.title}» حذف شد`);
      await invalidate();
      setDel(null);
    } catch (e) {
      toastError(e, "حذف ویژگی ممکن نیست");
    } finally {
      setDeleting(false);
    }
  }

  const pageIds = rows.map((r) => r._id);
  const catTitle = (id: string) => cats.options.find((o) => o.value === id)?.label;

  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader
        title="ویژگی‌های دسته‌بندی"
        description="تعریف مشخصات فنی پویا برای فرم محصولات و فیلترهای فروشگاه"
        icon={<ListChecks className="h-5 w-5" />}
        actions={
          <>
            <Button variant="outline" onClick={() => setPreview(true)}>
              <GitBranch /> پیش‌نمایش ارث‌بری
            </Button>
            <Button variant="outline" onClick={() => setBulkCreate(true)}>
              <Upload /> ایجاد گروهی
            </Button>
            <Button variant="gold" onClick={() => setForm({ open: true, opt: null })}>
              <Plus /> ویژگی جدید
            </Button>
          </>
        }
      />
      <FilterCard
        activeCount={countActiveFilters(f.filters, ["sort"])}
        onReset={f.reset}
        search={<SearchInput value={f.filters.search} onChange={(v) => f.set("search", v)} placeholder="جستجو در عنوان یا کلید…" />}
        extra={
          <SelectField
            className="w-36"
            allLabel={false}
            value={f.filters.sort}
            onChange={(v) => f.set("sort", v)}
            options={[
              { value: "newest", label: "جدیدترین" },
              { value: "oldest", label: "قدیمی‌ترین" },
              { value: "order", label: "ترتیب" },
              { value: "title", label: "عنوان" },
            ]}
          />
        }
      >
        <Field label="دسته‌بندی">
          <SelectField value={f.filters.category} onChange={(v) => f.set("category", v)} options={cats.options} />
        </Field>
        <Field label="نوع">
          <SelectField value={f.filters.type} onChange={(v) => f.set("type", v)} options={mapOptions(OPTION_TYPE)} />
        </Field>
        <Field label="اجباری">
          <SelectField value={f.filters.required} onChange={(v) => f.set("required", v)} options={[{ value: "true", label: "بله" }, { value: "false", label: "خیر" }]} />
        </Field>
        <Field label="قابل فیلتر">
          <SelectField value={f.filters.isFilterable} onChange={(v) => f.set("isFilterable", v)} options={[{ value: "true", label: "بله" }, { value: "false", label: "خیر" }]} />
        </Field>
      </FilterCard>

      <BulkBar
        count={sel.count}
        onClear={sel.clear}
        onDeleteSelected={() => setBulkTarget({ ids: sel.ids })}
        onDeleteAll={() => setBulkTarget({ all: true, filters: { category: f.filters.category } })}
        allLabel={f.filters.category ? `حذف همه ویژگی‌های «${catTitle(f.filters.category) ?? "دسته"}»` : "حذف همه ویژگی‌ها"}
      />

      <Panel className="rounded-2xl">
        {/* ── Mobile: data cards ── */}
        <MobileList>
          <MobileState loading={q.isPending} error={q.error} empty={rows.length === 0} onRetry={() => q.refetch()}>
            {rows.map((o) => (
              <DataCard
                key={o._id}
                selected={sel.has(o._id)}
                checkbox={<Checkbox className="mt-1.5" checked={sel.has(o._id)} onCheckedChange={() => sel.toggle(o._id)} aria-label={`انتخاب ${o.title}`} />}
                title={o.title}
                subtitle={<Mono className="block truncate">{o.key}</Mono>}
                badge={<ToneBadge tone={TYPE_TONE[o.type] ?? "neutral"}>{OPTION_TYPE[o.type] ?? o.type}</ToneBadge>}
                footer={
                  <CardActions>
                    <Button variant="outline" onClick={() => setForm({ open: true, opt: o })}><Pencil /> ویرایش</Button>
                    <Button variant="soft-danger" onClick={() => setDel(o)}><Trash2 /> حذف</Button>
                  </CardActions>
                }
              >
                <CardFields
                  items={[
                    { label: "دسته", value: typeof o.category === "object" ? o.category.title : (catTitle(o.category) ?? "—") },
                    { label: "ترتیب", value: formatNumber(o.order) },
                    { label: "اجباری", value: o.required ? <Pill tone="danger">اجباری</Pill> : <span className="font-normal text-muted-foreground">—</span> },
                    { label: "قابل فیلتر", value: o.isFilterable ? <Pill tone="success">بله</Pill> : <span className="font-normal text-muted-foreground">—</span> },
                    ...(o.type === "number"
                      ? [{ label: "واحد / بازه", wide: true, value: <OptionRange o={o} /> }]
                      : []),
                    ...((o.values?.length ?? 0) > 0
                      ? [{ label: "مقادیر مجاز", wide: true, value: <ValueChips values={o.values ?? []} /> }]
                      : []),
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
              <Th primary>ویژگی</Th>
              <Th>نوع</Th>
              <Th>دسته</Th>
              <Th>واحد / بازه</Th>
              <Th>مقادیر مجاز</Th>
              <Th>اجباری</Th>
              <Th>فیلتر</Th>
              <Th>ترتیب</Th>
              <Th>عملیات</Th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isPending ? (
              <TableLoading cols={10} />
            ) : q.error || rows.length === 0 ? (
              <TableEmpty cols={10} error={q.error} onRetry={() => q.refetch()} />
            ) : (
              rows.map((o) => (
                <TableRow key={o._id} data-state={sel.has(o._id) ? "selected" : undefined}>
                  <Td>
                    <Checkbox checked={sel.has(o._id)} onCheckedChange={() => sel.toggle(o._id)} aria-label={`انتخاب ${o.title}`} />
                  </Td>
                  <Td primary>
                    <div className="font-semibold">{o.title}</div>
                    <Mono className="block text-right text-muted-foreground">{o.key}</Mono>
                  </Td>
                  <Td><ToneBadge tone={TYPE_TONE[o.type] ?? "neutral"}>{OPTION_TYPE[o.type] ?? o.type}</ToneBadge></Td>
                  <Td className="whitespace-nowrap text-sm">{typeof o.category === "object" ? o.category.title : catTitle(o.category)}</Td>
                  <Td className="whitespace-nowrap text-xs">{o.type === "number" ? <OptionRange o={o} /> : "—"}</Td>
                  <Td className="max-w-64">
                    {(o.values?.length ?? 0) > 0 ? <ValueChips values={o.values ?? []} /> : <span className="text-muted-foreground">—</span>}
                  </Td>
                  <Td>{o.required ? <Pill tone="danger">اجباری</Pill> : <span className="text-muted-foreground">—</span>}</Td>
                  <Td>{o.isFilterable ? <Pill tone="success">بله</Pill> : <span className="text-muted-foreground">—</span>}</Td>
                  <Td>{formatNumber(o.order)}</Td>
                  <Td>
                    <RowActions>
                      <Button size="icon" variant="ghost" className="h-9 w-9" onClick={() => setForm({ open: true, opt: o })} aria-label="ویرایش">
                        <Pencil />
                      </Button>
                      <Button size="icon" variant="soft-danger" className="h-9 w-9" onClick={() => setDel(o)} aria-label="حذف">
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

      <OptionFormDialog open={form.open} option={form.opt} onClose={() => setForm({ open: false, opt: null })} />
      <InheritancePreview open={preview} onOpenChange={setPreview} initialCategory={f.filters.category} />
      <BulkCreateModal<{ title: string; key: string; type: string; category: string; values: string; unit: string; required: boolean }>
        open={bulkCreate}
        onOpenChange={setBulkCreate}
        title="ایجاد گروهی ویژگی‌ها"
        endpoint="/api/options/bulk"
        emptyRow={() => ({ title: "", key: "", type: "string", category: "", values: "", unit: "", required: false })}
        toPayload={(r) => {
          const out: Record<string, unknown> = { title: r.title.trim(), key: r.key.trim().toLowerCase(), type: r.type, category: r.category, required: r.required };
          if (r.type === "select" || r.type === "multiselect") out.values = r.values.split(/[,،]/).map((s) => s.trim()).filter(Boolean);
          if (r.type === "number" && r.unit.trim()) out.unit = r.unit.trim();
          return out;
        }}
        jsonExample={JSON.stringify(
          [
            { title: "وزن", key: "weight", type: "number", category: "<categoryId>", unit: "گرم", min: 0, max: 5000 },
            { title: "رنگ", key: "color", type: "select", category: "<categoryId>", values: ["مشکی", "سفید"], required: true, isFilterable: true },
          ],
          null,
          2,
        )}
        columns={[
          { key: "title", label: "عنوان *", render: (r, set) => <Input value={r.title} onChange={(e) => set({ title: e.target.value })} className="h-8" /> },
          { key: "key", label: "کلید *", className: "w-32", render: (r, set) => <Input value={r.key} dir="ltr" onChange={(e) => set({ key: e.target.value.toLowerCase() })} className="h-8 font-mono" /> },
          { key: "type", label: "نوع", className: "w-32", render: (r, set) => <SelectField value={r.type} allLabel={false} onChange={(v) => set({ type: v })} options={mapOptions(OPTION_TYPE)} className="h-8" /> },
          { key: "category", label: "دسته *", className: "w-48", render: (r, set) => <SelectField value={r.category} allLabel={false} placeholder="انتخاب دسته" onChange={(v) => set({ category: v })} options={cats.options} className="h-8" /> },
          {
            key: "values",
            label: "مقادیر / واحد",
            render: (r, set) =>
              r.type === "number" ? (
                <Input value={r.unit} placeholder="واحد (مثلاً GB)" onChange={(e) => set({ unit: e.target.value })} className="h-8" />
              ) : (
                <Input value={r.values} disabled={r.type !== "select" && r.type !== "multiselect"} placeholder="با کاما جدا کنید" onChange={(e) => set({ values: e.target.value })} className="h-8" />
              ),
          },
          { key: "required", label: "اجباری", className: "w-16", render: (r, set) => <Checkbox checked={r.required} onCheckedChange={(v) => set({ required: Boolean(v) })} /> },
        ]}
      />
      <BulkDeleteModal open={!!bulkTarget} onOpenChange={(v) => !v && setBulkTarget(null)} endpoint="/api/options/bulk" target={bulkTarget} title="حذف گروهی ویژگی‌ها" onCompleted={() => sel.clear()} />
      <ConfirmDialog
        open={!!del}
        onOpenChange={(v) => !v && setDel(null)}
        title="حذف ویژگی"
        description={del ? `ویژگی «${del.title}» (${del.key}) حذف شود؟ اگر روی محصولی استفاده شده باشد، حذف رد می‌شود.` : undefined}
        confirmLabel="حذف"
        loading={deleting}
        onConfirm={doDelete}
      />
    </div>
  );
}

function OptionRange({ o }: { o: CategoryOption }) {
  const hasRange = o.min != null || o.max != null;
  if (!o.unit && !hasRange) return <span className="font-normal text-muted-foreground">—</span>;
  return (
    <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
      {o.unit && <Pill tone="navy" className="px-2.5 py-0.5">{o.unit}</Pill>}
      {hasRange && <span>{formatNumber(o.min ?? "—")} تا {formatNumber(o.max ?? "—")}</span>}
    </span>
  );
}

function ValueChips({ values }: { values: string[] }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1 sm:justify-center">
      {values.slice(0, 5).map((v) => (
        <span key={v} className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-normal">{v}</span>
      ))}
      {values.length > 5 && <span className="text-[11px] font-normal text-muted-foreground">+{formatNumber(values.length - 5)}</span>}
    </div>
  );
}

function OptionFormDialog({ open, option, onClose }: { open: boolean; option: CategoryOption | null; onClose: () => void }) {
  const cats = useAllCategories();
  const invalidate = useInvalidateAdmin();
  const editing = !!option;
  const empty = { title: "", key: "", type: "string" as OptionType, category: "", unit: "", min: "", max: "", values: [] as string[], guide: "", required: false, isFilterable: false, order: "0" };
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    setV(
      option
        ? {
            title: option.title,
            key: option.key,
            type: option.type,
            category: refId(option.category),
            unit: option.unit ?? "",
            min: option.min != null ? String(option.min) : "",
            max: option.max != null ? String(option.max) : "",
            values: option.values ?? [],
            guide: option.guide ?? "",
            required: option.required,
            isFilterable: option.isFilterable,
            order: String(option.order ?? 0),
          }
        : empty,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, option]);

  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const isNum = v.type === "number";
  const isSel = v.type === "select" || v.type === "multiselect";
  const min = parseNum(v.min);
  const max = parseNum(v.max);

  const local: string[] = [];
  if (!editing && v.key && !/^[a-z][a-z0-9_]*$/.test(v.key)) local.push("شناسه انگلیسی باید با یک حرف کوچک انگلیسی شروع شود و فقط شامل حروف انگلیسی کوچک، عدد و زیرخط (_) باشد");
  if (isNum && min !== null && max !== null && max < min) local.push("حداکثر باید بزرگ‌تر یا مساوی حداقل باشد");
  if (isSel && v.values.length === 0) local.push("برای این نوع حداقل یک مقدار مجاز لازم است");
  if (v.title.length > 100) local.push("عنوان حداکثر ۱۰۰ کاراکتر است");

  async function save() {
    setErrors([]);
    const payload: Record<string, unknown> = {
      title: v.title.trim(),
      guide: v.guide,
      required: v.required,
      isFilterable: v.isFilterable,
      order: parseNum(v.order) ?? 0,
    };
    // key / type / category are immutable after creation → never sent in PUT.
    if (!editing) Object.assign(payload, { key: v.key, type: v.type, category: v.category });
    if (isNum) {
      if (v.unit.trim()) payload.unit = v.unit.trim();
      if (min !== null) payload.min = min;
      if (max !== null) payload.max = max;
    }
    if (isSel) payload.values = v.values;
    setSaving(true);
    try {
      const res = editing ? await api.put(`/api/options/${option!._id}`, payload) : await api.post("/api/options", payload);
      toastSuccess(res.message || "ویژگی ذخیره شد");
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
          <DialogTitle>{editing ? `ویرایش ویژگی «${option?.title}»` : "ایجاد ویژگی جدید"}</DialogTitle>
          <DialogDescription>ویژگی‌ها به‌صورت خودکار به زیردسته‌ها ارث می‌رسند.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="عنوان" required counter={{ value: v.title.length, max: 100 }}>
            <Input value={v.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label={<span className="inline-flex items-center gap-1">شناسه انگلیسی {editing && <Lock className="h-3 w-3" />}</span>} required hint={editing ? "پس از ایجاد قابل تغییر نیست" : "شناسه انگلیسی (فقط حروف انگلیسی کوچک، اعداد و زیرخط — مثال: screen_size)"}>
            <Input value={v.key} disabled={editing} dir="ltr" placeholder="screen_size" className="font-mono" onChange={(e) => set("key", e.target.value.toLowerCase().replace(/\s/g, "_"))} />
          </Field>
          <Field label={<span className="inline-flex items-center gap-1">نوع {editing && <Lock className="h-3 w-3" />}</span>} required>
            <SelectField value={v.type} disabled={editing} allLabel={false} onChange={(x) => set("type", x as OptionType)} options={mapOptions(OPTION_TYPE)} />
          </Field>
          <Field label={<span className="inline-flex items-center gap-1">دسته‌بندی {editing && <Lock className="h-3 w-3" />}</span>} required>
            <SelectField value={v.category} disabled={editing} allLabel={false} placeholder="انتخاب دسته" onChange={(x) => set("category", x)} options={cats.options} />
          </Field>
          {isNum && (
            <>
              <Field label="واحد" counter={{ value: v.unit.length, max: 50 }} hint="مثلاً GB، گرم، اینچ">
                <Input value={v.unit} onChange={(e) => set("unit", e.target.value)} />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="حداقل">
                  <NumberInput decimal value={v.min} onChange={(x) => set("min", x)} />
                </Field>
                <Field label="حداکثر">
                  <NumberInput decimal value={v.max} onChange={(x) => set("max", x)} />
                </Field>
              </div>
            </>
          )}
          {isSel && (
            <Field label="مقادیر مجاز" required className="sm:col-span-2">
              <TagInput value={v.values} onChange={(x) => set("values", x)} />
              {editing && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-warning-strong">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> اگر مقداری را حذف کنید که روی محصولات استفاده شده است، تغییرات ذخیره نمی‌شود.
                </p>
              )}
            </Field>
          )}
          <Field label="راهنما (نمایش در فرم محصول)" counter={{ value: v.guide.length, max: 500 }} className="sm:col-span-2">
            <Textarea value={v.guide} rows={2} onChange={(e) => set("guide", e.target.value)} />
          </Field>
          <SwitchField label="اجباری" hint="محصول بدون این مقدار ذخیره نمی‌شود" checked={v.required} onChange={(x) => set("required", x)} />
          <SwitchField label="قابل فیلتر" hint="نمایش در فیلترهای فروشگاه" checked={v.isFilterable} onChange={(x) => set("isFilterable", x)} />
          <Field label="ترتیب نمایش">
            <NumberInput value={v.order} onChange={(x) => set("order", x)} />
          </Field>
        </div>
        {(errors.length > 0 || local.length > 0) && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger-strong">
            <ErrorBullets messages={[...local, ...errors]} />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>انصراف</Button>
          <Button variant="gold" onClick={save} disabled={saving || local.length > 0 || !v.title.trim() || (!editing && (!v.key || !v.category))}>
            {saving && <Spinner />}
            {editing ? "ذخیره تغییرات" : "ایجاد ویژگی"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InheritancePreview({ open, onOpenChange, initialCategory }: { open: boolean; onOpenChange: (v: boolean) => void; initialCategory: string }) {
  const cats = useAllCategories();
  const [cat, setCat] = useState(initialCategory);
  useEffect(() => {
    if (open && initialCategory) setCat(initialCategory);
  }, [open, initialCategory]);
  const q = useAdminQuery<CategoryOption[] | { options: CategoryOption[] }>(open && cat ? `/api/options/category/${cat}` : null);
  const raw = q.data?.data;
  const list = Array.isArray(raw) ? raw : (raw?.options ?? []);
  const own = list.filter((o) => !o.inherited);
  const inherited = list.filter((o) => o.inherited);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" stickyClose className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>پیش‌نمایش ویژگی‌های نهایی دسته (همراه با ارث‌بری)</SheetTitle>
          <SheetDescription>فهرست نهایی ویژگی‌های یک دسته، شامل ویژگی‌هایی که از دسته‌های والد به ارث رسیده‌اند.</SheetDescription>
        </SheetHeader>
        <div className="mt-4 space-y-4">
          <SelectField value={cat} allLabel={false} placeholder="یک دسته انتخاب کنید" onChange={setCat} options={cats.options} />
          {!cat ? (
            <p className="py-8 text-center text-sm text-muted-foreground">برای مشاهده، یک دسته انتخاب کنید.</p>
          ) : q.isPending ? (
            <div className="flex justify-center py-8"><Spinner /></div>
          ) : (
            <>
              <OptionGroup title="ویژگی‌های اختصاصی این دسته" items={own} />
              <OptionGroup title="ارث‌بری از دسته‌های والد" items={inherited} inherited />
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function OptionGroup({ title, items, inherited }: { title: string; items: CategoryOption[]; inherited?: boolean }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm font-bold">
        {title} <ToneBadge tone={inherited ? "info" : "gold"}>{formatNumber(items.length)}</ToneBadge>
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">موردی وجود ندارد</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((o) => (
            <li key={o._id} className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
              <span className="flex-1">
                <span className="font-medium">{o.title}</span> <Mono className="text-muted-foreground">{o.key}</Mono>
                {inherited && typeof o.category === "object" && <span className="block text-[11px] text-muted-foreground">از «{o.category.title}»</span>}
              </span>
              <ToneBadge tone={TYPE_TONE[o.type] ?? "neutral"}>{OPTION_TYPE[o.type]}</ToneBadge>
              {o.required && <ToneBadge tone="danger">*</ToneBadge>}
              {inherited && <ToneBadge tone="info">ارث‌بری</ToneBadge>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
