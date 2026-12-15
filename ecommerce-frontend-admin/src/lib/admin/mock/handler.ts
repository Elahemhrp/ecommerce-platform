// In-browser mock of the Node/Express admin REST API (portfolio demo mode).
// Mirrors response envelopes, pagination formats, validation messages and the
// two-step (428 → confirmationToken) bulk delete protocol.
import { getDb, slugify, type MockDb } from "./seed";
import type { Category, CategoryOption, Discount, Order, Product, Review, Ticket, User } from "../types";

export interface MockResponse {
  status: number;
  body?: unknown;
  text?: string;
}

type Q = URLSearchParams;
type Body = Record<string, unknown> | Array<Record<string, unknown>> | undefined;

const OID = /^[0-9a-fA-F]{24}$/;
const ok = (data: unknown, extra: Record<string, unknown> = {}, message = "عملیات با موفقیت انجام شد"): MockResponse => ({
  status: 200,
  body: { success: true, message, data, ...extra },
});
const created = (data: unknown, message = "با موفقیت ایجاد شد"): MockResponse => ({ status: 201, body: { success: true, message, data } });
const fail = (status: number, message: string, extra: Record<string, unknown> = {}): MockResponse => ({
  status,
  body: { success: false, message, ...extra },
});
const noContent = (): MockResponse => ({ status: 204 });

function newOid() {
  const ts = Math.floor(Date.now() / 1000).toString(16).padStart(8, "0");
  let rest = "";
  for (let i = 0; i < 16; i++) rest += Math.floor(Math.random() * 16).toString(16);
  return ts + rest;
}

// ---------- shared query helpers ----------
function pageParams(q: Q) {
  const page = Math.max(1, parseInt(q.get("page") ?? "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.get("limit") ?? "10", 10) || 10));
  return { page, limit };
}
function paginate<T>(items: T[], q: Q) {
  const { page, limit } = pageParams(q);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  return {
    data: items.slice((page - 1) * limit, page * limit),
    pagination: { totalItems, totalPages, currentPage: page, limit, hasNextPage: page < totalPages, hasPrevPage: page > 1 },
  };
}
function endOfDay(d: string) {
  return new Date(`${d}T23:59:59.999Z`).getTime();
}
function startOfDay(d: string) {
  return new Date(`${d}T00:00:00.000Z`).getTime();
}
function dateIn(value: string | null | undefined, q: Q, fromKey: string, toKey: string) {
  const from = q.get(fromKey);
  const to = q.get(toKey);
  if (!from && !to) return true;
  if (!value) return false;
  const t = new Date(value).getTime();
  if (from && t < startOfDay(from)) return false;
  if (to && t > endOfDay(to)) return false;
  return true;
}
function rangeErrors(q: Q, pairs: Array<[string, string, "date" | "number"]>): string[] {
  const errs: string[] = [];
  for (const [a, b, kind] of pairs) {
    const x = q.get(a);
    const y = q.get(b);
    if (!x || !y) continue;
    if (kind === "date" ? x > y : Number(x) > Number(y)) errs.push(`"${a}" نباید بزرگ‌تر از "${b}" باشد`);
  }
  return errs;
}
function boolParam(q: Q, key: string): boolean | null {
  const v = q.get(key);
  if (v === "true") return true;
  if (v === "false") return false;
  return null;
}
function objIdErrors(q: Q, keys: string[]) {
  return keys.filter((k) => q.get(k) && !OID.test(q.get(k) as string)).map((k) => `"${k}" باید یک شناسه معتبر ۲۴ کاراکتری باشد`);
}
const norm = (s: unknown) => String(s ?? "").toLowerCase();
const byDate = (k: string, dir: 1 | -1) => (a: Record<string, unknown>, b: Record<string, unknown>) =>
  dir * (new Date(String(a[k] ?? 0)).getTime() - new Date(String(b[k] ?? 0)).getTime());

const uref = (u?: User) =>
  u ? { _id: u._id, firstName: u.firstName, lastName: u.lastName, phoneNumber: u.phoneNumber, email: u.email } : null;

// ---------- category helpers ----------
function catById(db: MockDb, id: string) {
  return db.categories.find((c) => c._id === id);
}
function descendants(db: MockDb, id: string): string[] {
  const out: string[] = [];
  const walk = (pid: string) => {
    for (const c of db.categories) if (c.parent === pid) { out.push(c._id); walk(c._id); }
  };
  walk(id);
  return out;
}
function ancestorsOf(db: MockDb, id: string): string[] {
  const out: string[] = [];
  let cur = catById(db, id);
  while (cur && cur.parent) {
    out.push(cur.parent as string);
    cur = catById(db, cur.parent as string);
  }
  return out;
}
function depth(db: MockDb, id: string) {
  return ancestorsOf(db, id).length;
}
function decorateCategory(db: MockDb, c: Category): Category {
  const p = c.parent ? catById(db, c.parent as string) : null;
  return {
    ...c,
    parent: p ? { _id: p._id, title: p.title } : null,
    childrenCount: db.categories.filter((x) => x.parent === c._id).length,
    productCount: db.products.filter((x) => x.categoryId === c._id).length,
  };
}
function effectiveOptions(db: MockDb, catId: string): CategoryOption[] {
  const chain = [catId, ...ancestorsOf(db, catId)];
  const out: CategoryOption[] = [];
  chain.forEach((cid, i) => {
    for (const o of db.options.filter((x) => x.category === cid).sort((a, b) => a.order - b.order)) {
      const c = catById(db, cid);
      out.push({ ...o, category: { _id: cid, title: c?.title ?? "" }, inherited: i > 0 });
    }
  });
  return out;
}
function decorateOption(db: MockDb, o: CategoryOption): CategoryOption {
  const c = catById(db, o.category as string);
  return { ...o, category: { _id: o.category as string, title: c?.title ?? "—" } };
}
function decorateProduct(db: MockDb, p: Product): Product {
  const c = catById(db, p.categoryId as string);
  return { ...p, categoryId: { _id: p.categoryId as string, title: c?.title ?? "—", slug: c?.slug } };
}
function optionUsage(db: MockDb, o: CategoryOption) {
  const cats = [o.category as string, ...descendants(db, o.category as string)];
  return db.products.filter((p) => cats.includes(p.categoryId as string) && p.options && p.options[o.key] !== undefined);
}

// ---------- confirmation token (demo-signed) ----------
function b64(s: string) {
  return btoa(unescape(encodeURIComponent(s))).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function unb64(s: string) {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/");
  return decodeURIComponent(escape(atob(pad + "===".slice((pad.length + 3) % 4))));
}
function fingerprint(ids: string[]) {
  const s = [...ids].sort().join(",");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return String(h);
}

interface BulkSpec<T> {
  module: string;
  label: string;
  items: T[];
  idOf: (x: T) => string;
  titleOf: (x: T) => string;
  allFilters: string[];
  matchAll: (x: T, q: Q) => boolean | string; // string => validation error
  canDelete?: (x: T, deleting: Set<string>) => string | null;
  sortForDelete?: (a: T, b: T) => number;
  remove: (ids: Set<string>) => void;
}
function bulkDelete<T>(q: Q, spec: BulkSpec<T>): MockResponse {
  const idsParam = q.get("ids");
  const all = q.get("all") === "true";
  if (idsParam && all) return fail(400, 'ارسال هم‌زمان "ids" و "all=true" مجاز نیست');
  if (!idsParam && !all) return fail(400, 'یکی از پارامترهای "ids" یا "all=true" الزامی است');
  if (!all) {
    const extra = spec.allFilters.filter((f) => q.has(f));
    if (extra.length) return fail(400, extra.map((f) => `پارامتر "${f}" فقط همراه all=true مجاز است`).join(" | "));
  }
  let targets: T[];
  if (all) {
    const errs: string[] = [];
    targets = spec.items.filter((x) => {
      const m = spec.matchAll(x, q);
      if (typeof m === "string") { if (!errs.includes(m)) errs.push(m); return false; }
      return m;
    });
    if (errs.length) return fail(400, errs.join(" | "));
  } else {
    const ids = (idsParam ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    if (ids.length > 100) return fail(400, "حداکثر ۱۰۰ شناسه در هر درخواست مجاز است");
    const bad = ids.filter((id) => spec.module !== "orders" && !OID.test(id));
    if (bad.length) return fail(400, bad.map((id) => `شناسه نامعتبر: ${id}`).join(" | "));
    const set = new Set(ids);
    targets = spec.items.filter((x) => set.has(spec.idOf(x)));
  }
  if (targets.length === 0) return fail(404, "هیچ موردی مطابق با درخواست برای حذف یافت نشد");
  const fp = fingerprint(targets.map(spec.idOf));
  const token = q.get("confirmationToken");
  if (!token) {
    const payload = { m: spec.module, fp, n: targets.length, exp: Date.now() + 120000 };
    return {
      status: 428,
      body: {
        success: false,
        message: `آیا مطمئن هستید که می‌خواهید ${targets.length.toLocaleString("fa-IR")} ${spec.label} حذف شوند؟ این عملیات غیرقابل بازگشت است.`,
        data: { count: targets.length, preview: targets.slice(0, 10).map(spec.titleOf) },
        meta: {
          requiresConfirmation: true,
          confirmationToken: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${b64(JSON.stringify(payload))}.demo-signature`,
          expiresInSeconds: 120,
        },
      },
    };
  }
  let payload: { m: string; fp: string; n: number; exp: number };
  try {
    payload = JSON.parse(unb64(token.split(".")[1] ?? ""));
  } catch {
    return fail(400, "کد تایید نامعتبر است");
  }
  if (payload.m !== spec.module) return fail(400, "کد تایید متعلق به این عملیات نیست");
  if (Date.now() > payload.exp) return fail(400, "کد تایید منقضی شده است؛ دوباره درخواست بدهید");
  if (payload.fp !== fp || payload.n !== targets.length)
    return fail(409, "تعداد موارد هدف از زمان تایید تغییر کرده است؛ دوباره درخواست بدهید و تایید کنید");

  const ordered = spec.sortForDelete ? [...targets].sort(spec.sortForDelete) : targets;
  const deleting = new Set<string>();
  const skipped: Array<{ id: string; title: string; reason: string }> = [];
  for (const t of ordered) {
    const reason = spec.canDelete?.(t, deleting) ?? null;
    if (reason) skipped.push({ id: spec.idOf(t), title: spec.titleOf(t), reason });
    else deleting.add(spec.idOf(t));
  }
  spec.remove(deleting);
  return ok(
    { requested: targets.length, deleted: deleting.size, skipped },
    {},
    `${deleting.size.toLocaleString("fa-IR")} مورد با موفقیت حذف شد`,
  );
}

// ---------- validation helpers ----------
const isUri = (s: unknown) => typeof s === "string" && /^https?:\/\/[^\s]+$/i.test(s);
function unknownFields(body: Record<string, unknown>, allowed: string[]) {
  return Object.keys(body).filter((k) => !allowed.includes(k)).map((k) => `فیلد "${k}" مجاز نیست`);
}

function validateCategory(db: MockDb, b: Record<string, unknown>, editing?: Category): string[] {
  const e: string[] = [];
  e.push(...unknownFields(b, ["title", "parent", "description", "image", "order", "isActive", "metaTitle", "metaDescription"]));
  if (!editing || b.title !== undefined) {
    const t = String(b.title ?? "").trim();
    if (t.length < 2 || t.length > 100) e.push("عنوان دسته باید بین ۲ تا ۱۰۰ کاراکتر باشد");
  }
  if (b.parent && (typeof b.parent !== "string" || !OID.test(b.parent))) e.push('"parent" باید شناسه معتبر باشد');
  else if (b.parent && !catById(db, b.parent as string)) e.push("دسته والد یافت نشد");
  if (b.description && String(b.description).length > 1000) e.push("توضیحات حداکثر ۱۰۰۰ کاراکتر است");
  if (b.image && !isUri(b.image)) e.push('"image" باید یک آدرس معتبر باشد');
  if (b.order !== undefined && (!Number.isInteger(b.order) || (b.order as number) < 0)) e.push('"order" باید عدد صحیح نامنفی باشد');
  if (b.metaTitle && String(b.metaTitle).length > 60) e.push("عنوان متا حداکثر ۶۰ کاراکتر است");
  if (b.metaDescription && String(b.metaDescription).length > 160) e.push("توضیحات متا حداکثر ۱۶۰ کاراکتر است");
  return e;
}

function validateProductOptions(db: MockDb, catId: string, opts: Record<string, unknown> | undefined): string[] {
  const defs = effectiveOptions(db, catId);
  const e: string[] = [];
  const o = opts ?? {};
  for (const k of Object.keys(o)) if (!defs.find((d) => d.key === k)) e.push(`ویژگی "${k}" برای این دسته تعریف نشده است`);
  for (const d of defs) {
    const v = o[d.key];
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) {
      if (d.required) e.push(`ویژگی «${d.title}» الزامی است`);
      continue;
    }
    if (d.type === "number") {
      if (typeof v !== "number" || Number.isNaN(v)) e.push(`ویژگی «${d.title}» باید عدد باشد`);
      else {
        if (d.min != null && v < d.min) e.push(`ویژگی «${d.title}» نباید کمتر از ${d.min} باشد`);
        if (d.max != null && v > d.max) e.push(`ویژگی «${d.title}» نباید بیشتر از ${d.max} باشد`);
      }
    } else if (d.type === "boolean" && typeof v !== "boolean") e.push(`ویژگی «${d.title}» باید true یا false باشد`);
    else if (d.type === "select" && !(d.values ?? []).includes(String(v))) e.push(`مقدار «${v}» برای ویژگی «${d.title}» مجاز نیست`);
    else if (d.type === "multiselect") {
      if (!Array.isArray(v)) e.push(`ویژگی «${d.title}» باید آرایه باشد`);
      else for (const x of v) if (!(d.values ?? []).includes(String(x))) e.push(`مقدار «${x}» برای ویژگی «${d.title}» مجاز نیست`);
    } else if (d.type === "string" && typeof v !== "string") e.push(`ویژگی «${d.title}» باید متن باشد`);
  }
  return e;
}

const PRODUCT_FIELDS = ["title", "description", "price", "stock", "categoryId", "images", "tags", "options", "metaTitle", "metaDescription", "canonicalUrl"];
function validateProduct(db: MockDb, b: Record<string, unknown>, editing?: Product): string[] {
  const e: string[] = [];
  e.push(...unknownFields(b, PRODUCT_FIELDS));
  const has = (k: string) => !editing || b[k] !== undefined;
  if (has("title")) { const t = String(b.title ?? "").trim(); if (t.length < 3 || t.length > 100) e.push("عنوان محصول باید بین ۳ تا ۱۰۰ کاراکتر باشد"); }
  if (has("description") && String(b.description ?? "").trim().length < 10) e.push("توضیحات محصول باید حداقل ۱۰ کاراکتر باشد");
  if (has("price") && (!Number.isInteger(b.price) || (b.price as number) < 0)) e.push("قیمت باید عدد صحیح نامنفی باشد");
  if (b.stock !== undefined && (!Number.isInteger(b.stock) || (b.stock as number) < 0)) e.push("موجودی باید عدد صحیح نامنفی باشد");
  if (has("categoryId")) {
    if (typeof b.categoryId !== "string" || !OID.test(b.categoryId)) e.push('"categoryId" باید شناسه معتبر باشد');
    else if (!catById(db, b.categoryId)) e.push("دسته‌بندی انتخاب‌شده یافت نشد");
  }
  if (b.images !== undefined) {
    if (!Array.isArray(b.images)) e.push('"images" باید آرایه باشد');
    else b.images.forEach((u, i) => { if (!isUri(u)) e.push(`تصویر ${i + 1} آدرس معتبری نیست`); });
  }
  if (b.tags !== undefined && !Array.isArray(b.tags)) e.push('"tags" باید آرایه باشد');
  if (b.metaTitle && String(b.metaTitle).length > 60) e.push("عنوان متا حداکثر ۶۰ کاراکتر است");
  if (b.metaDescription && String(b.metaDescription).length > 160) e.push("توضیحات متا حداکثر ۱۶۰ کاراکتر است");
  if (b.canonicalUrl && !isUri(b.canonicalUrl)) e.push('"canonicalUrl" باید یک آدرس معتبر باشد');
  const catId = (b.categoryId as string) ?? (editing?.categoryId as string);
  if (catId && catById(db, catId) && (b.options !== undefined || !editing || b.categoryId !== undefined)) {
    e.push(...validateProductOptions(db, catId, (b.options as Record<string, unknown>) ?? (editing && !b.categoryId ? editing.options : {})));
  }
  return e;
}

const OPTION_FIELDS = ["title", "key", "type", "category", "unit", "min", "max", "values", "guide", "required", "isFilterable", "order"];
function validateOption(db: MockDb, b: Record<string, unknown>, editing?: CategoryOption): string[] {
  const e: string[] = [];
  e.push(...unknownFields(b, OPTION_FIELDS));
  if (editing) for (const k of ["key", "type", "category"]) if (b[k] !== undefined) e.push(`فیلد "${k}" پس از ایجاد قابل ویرایش نیست`);
  const type = (editing?.type ?? b.type) as string;
  if (!editing || b.title !== undefined) { const t = String(b.title ?? "").trim(); if (!t || t.length > 100) e.push("عنوان ویژگی الزامی و حداکثر ۱۰۰ کاراکتر است"); }
  if (!editing) {
    if (!/^[a-z][a-z0-9_]*$/.test(String(b.key ?? ""))) e.push('"key" باید با حرف کوچک انگلیسی شروع شود و فقط شامل a-z، 0-9 و _ باشد');
    if (!["string", "number", "boolean", "select", "multiselect"].includes(type)) e.push('"type" نامعتبر است');
    if (typeof b.category !== "string" || !OID.test(b.category)) e.push('"category" باید شناسه معتبر باشد');
    else if (!catById(db, b.category)) e.push("دسته‌بندی یافت نشد");
  }
  const isNum = type === "number";
  const isSel = type === "select" || type === "multiselect";
  if (!isNum) for (const k of ["unit", "min", "max"]) if (b[k] !== undefined && b[k] !== null && b[k] !== "") e.push(`فیلد "${k}" فقط برای نوع number مجاز است`);
  if (isNum) {
    if (b.unit && String(b.unit).length > 50) e.push("واحد حداکثر ۵۰ کاراکتر است");
    if (b.min != null && b.max != null && Number(b.max) < Number(b.min)) e.push('"max" باید بزرگ‌تر یا مساوی "min" باشد');
  }
  if (!isSel && b.values !== undefined && Array.isArray(b.values) && b.values.length) e.push('فیلد "values" فقط برای select و multiselect مجاز است');
  if (isSel && (!editing || b.values !== undefined)) {
    if (!Array.isArray(b.values) || b.values.length < 1) e.push("برای این نوع حداقل یک مقدار (values) الزامی است");
  }
  if (b.guide && String(b.guide).length > 500) e.push("راهنما حداکثر ۵۰۰ کاراکتر است");
  return e;
}
function optionKeyClash(db: MockDb, key: string, catId: string, ignoreId?: string) {
  const family = new Set([catId, ...ancestorsOf(db, catId), ...descendants(db, catId)]);
  return db.options.find((o) => o._id !== ignoreId && o.key === key && family.has(o.category as string));
}

// ---------- module handlers ----------
function listUsers(db: MockDb, q: Q): MockResponse {
  const errs = rangeErrors(q, [["createdFrom", "createdTo", "date"], ["lastLoginFrom", "lastLoginTo", "date"]]);
  if (errs.length) return fail(400, errs.join(" | "));
  const words = norm(q.get("search")).split(/\s+/).filter(Boolean).slice(0, 5);
  const role = q.get("role");
  const active = boolParam(q, "isActive");
  let items = db.users.filter((u) => {
    if (role && u.role !== role) return false;
    if (active !== null && u.isActive !== active) return false;
    if (!dateIn(u.createdAt, q, "createdFrom", "createdTo")) return false;
    if (!dateIn(u.lastLogin, q, "lastLoginFrom", "lastLoginTo")) return false;
    return words.every((w) => [u.firstName, u.lastName, u.email, u.phoneNumber].some((f) => norm(f).includes(w)));
  });
  const sort = q.get("sort") ?? "newest";
  items = [...items].sort(
    sort === "oldest" ? byDate("createdAt", 1) as never
    : sort === "name" ? ((a: User, b: User) => `${a.firstName}${a.lastName}`.localeCompare(`${b.firstName}${b.lastName}`, "fa")) as never
    : sort === "last_login" ? byDate("lastLogin", -1) as never
    : byDate("createdAt", -1) as never,
  );
  const { data, pagination } = paginate(items, q);
  return ok(data, { pagination });
}

function listCategoriesAdmin(db: MockDb, q: Q): MockResponse {
  const errs = rangeErrors(q, [["createdFrom", "createdTo", "date"]]);
  const parent = q.get("parent");
  if (parent && parent !== "root" && !OID.test(parent)) errs.push('"parent" باید "root" یا شناسه معتبر باشد');
  if (errs.length) return fail(400, errs.join(" | "));
  const s = norm(q.get("search"));
  const active = boolParam(q, "isActive");
  let items = db.categories.filter((c) => {
    if (parent === "root" && c.parent) return false;
    if (parent && parent !== "root" && c.parent !== parent) return false;
    if (active !== null && c.isActive !== active) return false;
    if (s && !norm(c.title).includes(s)) return false;
    return dateIn(c.createdAt, q, "createdFrom", "createdTo");
  });
  const sort = q.get("sort") ?? "order";
  items = [...items].sort(
    sort === "newest" ? byDate("createdAt", -1) as never
    : sort === "oldest" ? byDate("createdAt", 1) as never
    : sort === "title" ? ((a: Category, b: Category) => a.title.localeCompare(b.title, "fa")) as never
    : ((a: Category, b: Category) => depth(db, a._id) - depth(db, b._id) || a.order - b.order) as never,
  );
  const { data, pagination } = paginate(items.map((c) => decorateCategory(db, c)), q);
  return ok(data, { pagination });
}

function createCategory(db: MockDb, b: Record<string, unknown>): MockResponse {
  const e = validateCategory(db, b);
  if (e.length) return fail(400, e.join(" | "));
  const parent = (b.parent as string) || null;
  const title = String(b.title).trim();
  if (db.categories.some((c) => (c.parent ?? null) === parent && norm(c.title) === norm(title)))
    return fail(409, `دسته‌ای با عنوان «${title}» در همین سطح وجود دارد`);
  const c: Category = {
    _id: newOid(), title, slug: slugify(title), parent, description: (b.description as string) ?? "",
    image: (b.image as string) || null, order: (b.order as number) ?? 0, isActive: (b.isActive as boolean) ?? true,
    metaTitle: (b.metaTitle as string) ?? "", metaDescription: (b.metaDescription as string) ?? "", createdAt: new Date().toISOString(),
  };
  db.categories.push(c);
  return created(decorateCategory(db, c), "دسته‌بندی با موفقیت ایجاد شد");
}

function updateCategory(db: MockDb, id: string, b: Record<string, unknown>): MockResponse {
  const c = catById(db, id);
  if (!c) return fail(404, "دسته‌بندی یافت نشد");
  const e = validateCategory(db, b, c);
  if (e.length) return fail(400, e.join(" | "));
  const newParent = b.parent === undefined ? (c.parent as string | null) : ((b.parent as string) || null);
  if (newParent && (newParent === id || descendants(db, id).includes(newParent)))
    return fail(400, "دسته نمی‌تواند زیرمجموعه خودش یا فرزندانش باشد");
  const title = b.title !== undefined ? String(b.title).trim() : c.title;
  if (db.categories.some((x) => x._id !== id && (x.parent ?? null) === newParent && norm(x.title) === norm(title)))
    return fail(409, `دسته‌ای با عنوان «${title}» در همین سطح وجود دارد`);
  if (newParent !== (c.parent ?? null)) {
    const subtree = [id, ...descendants(db, id)];
    if (db.products.some((p) => subtree.includes(p.categoryId as string)))
      return fail(409, "امکان تغییر والد وجود ندارد؛ این دسته یا زیردسته‌هایش دارای محصول هستند");
    if (newParent) {
      const parentKeys = effectiveOptions(db, newParent).map((o) => o.key);
      const own = db.options.filter((o) => subtree.includes(o.category as string));
      const clash = own.find((o) => parentKeys.includes(o.key));
      if (clash) return fail(409, `کلید ویژگی «${clash.key}» با ویژگی‌های دسته والد جدید تداخل دارد`);
    }
  }
  Object.assign(c, b, { title, parent: newParent, slug: slugify(title), image: b.image === "" ? null : (b.image ?? c.image) });
  return ok(decorateCategory(db, c), {}, "دسته‌بندی بروزرسانی شد");
}

function bulkCreateCategories(db: MockDb, body: Body): MockResponse {
  if (!Array.isArray(body) || body.length < 1 || body.length > 100) return fail(400, "بدنه درخواست باید آرایه‌ای از ۱ تا ۱۰۰ دسته‌بندی باشد");
  const errs: string[] = [];
  const seen = new Set<string>();
  body.forEach((row, i) => {
    const label = `ردیف ${i + 1} («${String(row.title ?? "")}»)`;
    for (const e of validateCategory(db, row)) errs.push(`${label}: ${e}`);
    const key = `${(row.parent as string) || "root"}::${norm(String(row.title ?? "").trim())}`;
    if (seen.has(key)) errs.push(`${label}: این دسته‌بندی در همین درخواست تکراری است`);
    seen.add(key);
    if (db.categories.some((c) => (c.parent ?? null) === ((row.parent as string) || null) && norm(c.title) === norm(String(row.title ?? "").trim())))
      errs.push(`${label}: دسته‌ای با این عنوان در همین سطح وجود دارد`);
  });
  if (errs.length) return fail(400, errs.join(" | "));
  const out = body.map((row) => {
    const c: Category = {
      _id: newOid(), title: String(row.title).trim(), slug: slugify(String(row.title)), parent: (row.parent as string) || null,
      description: (row.description as string) ?? "", image: (row.image as string) || null, order: (row.order as number) ?? 0,
      isActive: true, metaTitle: (row.metaTitle as string) ?? "", metaDescription: (row.metaDescription as string) ?? "", createdAt: new Date().toISOString(),
    };
    db.categories.push(c);
    return decorateCategory(db, c);
  });
  return created(out, `${out.length.toLocaleString("fa-IR")} دسته‌بندی ایجاد شد`);
}

function categoryDeleteReason(db: MockDb, id: string, deleting: Set<string> = new Set()) {
  if (db.categories.some((c) => c.parent === id && !deleting.has(c._id))) return "این دسته دارای زیردسته است";
  if (db.products.some((p) => p.categoryId === id)) return "این دسته دارای محصول است";
  return null;
}

function listOptions(db: MockDb, q: Q): MockResponse {
  const e = objIdErrors(q, ["category"]);
  if (e.length) return fail(400, e.join(" | "));
  const cat = q.get("category");
  const type = q.get("type");
  const req = boolParam(q, "required");
  const filt = boolParam(q, "isFilterable");
  const s = norm(q.get("search"));
  let items = db.options.filter((o) => {
    if (cat && o.category !== cat) return false;
    if (type && o.type !== type) return false;
    if (req !== null && o.required !== req) return false;
    if (filt !== null && o.isFilterable !== filt) return false;
    if (s && !norm(o.title).includes(s) && !norm(o.key).includes(s)) return false;
    return true;
  });
  const sort = q.get("sort") ?? "newest";
  items = [...items].sort(
    sort === "oldest" ? byDate("createdAt", 1) as never
    : sort === "order" ? ((a: CategoryOption, b: CategoryOption) => a.order - b.order) as never
    : sort === "title" ? ((a: CategoryOption, b: CategoryOption) => a.title.localeCompare(b.title, "fa")) as never
    : byDate("createdAt", -1) as never,
  );
  const { data, pagination } = paginate(items.map((o) => decorateOption(db, o)), q);
  return ok(data, { pagination });
}

function normalizeOptionBody(b: Record<string, unknown>) {
  const out = { ...b };
  if (typeof out.key === "string") out.key = out.key.toLowerCase();
  return out;
}

function createOption(db: MockDb, raw: Record<string, unknown>): MockResponse {
  const b = normalizeOptionBody(raw);
  const e = validateOption(db, b);
  if (e.length) return fail(400, e.join(" | "));
  if (optionKeyClash(db, b.key as string, b.category as string))
    return fail(409, `کلید «${b.key}» در این دسته یا دسته‌های والد/فرزند آن تکراری است`);
  const o = buildOption(b);
  db.options.push(o);
  return created(decorateOption(db, o), "ویژگی با موفقیت ایجاد شد");
}
function buildOption(b: Record<string, unknown>): CategoryOption {
  const isNum = b.type === "number";
  const isSel = b.type === "select" || b.type === "multiselect";
  return {
    _id: newOid(), title: String(b.title).trim(), key: b.key as string, type: b.type as CategoryOption["type"], category: b.category as string,
    unit: isNum ? ((b.unit as string) ?? "") : undefined, min: isNum ? ((b.min as number) ?? null) : null, max: isNum ? ((b.max as number) ?? null) : null,
    values: isSel ? (b.values as string[]) : [], guide: (b.guide as string) ?? "", required: Boolean(b.required), isFilterable: Boolean(b.isFilterable),
    order: (b.order as number) ?? 0, createdAt: new Date().toISOString(),
  };
}

function updateOption(db: MockDb, id: string, b: Record<string, unknown>): MockResponse {
  const o = db.options.find((x) => x._id === id);
  if (!o) return fail(404, "ویژگی یافت نشد");
  const e = validateOption(db, b, o);
  if (e.length) return fail(400, e.join(" | "));
  if (Array.isArray(b.values) && (o.type === "select" || o.type === "multiselect")) {
    const removed = (o.values ?? []).filter((v) => !(b.values as string[]).includes(v));
    const usedRemoved = removed.filter((v) =>
      optionUsage(db, o).some((p) => (Array.isArray(p.options[o.key]) ? (p.options[o.key] as string[]).includes(v) : p.options[o.key] === v)),
    );
    if (usedRemoved.length) return fail(409, `مقادیر «${usedRemoved.join("، ")}» روی محصولات استفاده شده‌اند و قابل حذف نیستند`);
  }
  Object.assign(o, b);
  return ok(decorateOption(db, o), {}, "ویژگی بروزرسانی شد");
}

function bulkCreateOptions(db: MockDb, body: Body): MockResponse {
  if (!Array.isArray(body) || body.length < 1 || body.length > 100) return fail(400, "بدنه درخواست باید آرایه‌ای از ۱ تا ۱۰۰ ویژگی باشد");
  const errs: string[] = [];
  const rows = body.map(normalizeOptionBody);
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const label = `ردیف ${i + 1} («${String(row.title ?? "")}»)`;
    for (const e of validateOption(db, row)) errs.push(`${label}: ${e}`);
    const k = `${row.category}::${row.key}`;
    if (seen.has(k)) errs.push(`${label}: این کلید در همین درخواست تکراری است`);
    seen.add(k);
    if (typeof row.key === "string" && typeof row.category === "string" && OID.test(row.category) && optionKeyClash(db, row.key, row.category))
      errs.push(`${label}: کلید «${row.key}» در این دسته یا دسته‌های والد/فرزند تکراری است`);
  });
  if (errs.length) return fail(400, errs.join(" | "));
  const out = rows.map((row) => { const o = buildOption(row); db.options.push(o); return decorateOption(db, o); });
  return created(out, `${out.length.toLocaleString("fa-IR")} ویژگی ایجاد شد`);
}

function parseOptionFilters(q: Q) {
  const eq: Record<string, string[]> = {};
  const range: Record<string, { min?: number; max?: number }> = {};
  for (const [k, v] of q.entries()) {
    const m = k.match(/^options\[([a-z0-9_]+)\](?:\[(min|max)\])?$/);
    if (!m) continue;
    if (m[2]) { range[m[1]] = range[m[1]] ?? {}; range[m[1]][m[2] as "min" | "max"] = Number(v); }
    else eq[m[1]] = v.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return { eq, range };
}

function listProducts(db: MockDb, q: Q): MockResponse {
  const errs = [...rangeErrors(q, [["minPrice", "maxPrice", "number"], ["createdFrom", "createdTo", "date"]]), ...objIdErrors(q, ["category"])];
  const tags = (q.get("tags") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (tags.length > 10) errs.push("حداکثر ۱۰ برچسب مجاز است");
  if (errs.length) return fail(400, errs.join(" | "));
  const s = norm(q.get("search"));
  const cat = q.get("category");
  const cats = cat ? new Set([cat, ...descendants(db, cat)]) : null;
  const minP = q.get("minPrice") ? Number(q.get("minPrice")) : null;
  const maxP = q.get("maxPrice") ? Number(q.get("maxPrice")) : null;
  const inStock = boolParam(q, "inStock");
  const { eq, range } = parseOptionFilters(q);
  let items = db.products.filter((p) => {
    if (s && !norm(p.title).includes(s) && !norm(p.description).includes(s) && !p.tags.some((t) => norm(t).includes(s))) return false;
    if (cats && !cats.has(p.categoryId as string)) return false;
    if (minP !== null && p.price < minP) return false;
    if (maxP !== null && p.price > maxP) return false;
    if (inStock === true && p.stock <= 0) return false;
    if (inStock === false && p.stock > 0) return false;
    if (tags.length && !tags.some((t) => p.tags.includes(t))) return false;
    if (!dateIn(p.createdAt, q, "createdFrom", "createdTo")) return false;
    for (const [k, vals] of Object.entries(eq)) {
      const v = p.options?.[k];
      if (v === undefined) return false;
      const arr = Array.isArray(v) ? v.map(String) : [String(v)];
      if (!vals.some((x) => arr.includes(x))) return false;
    }
    for (const [k, r] of Object.entries(range)) {
      const v = Number(p.options?.[k]);
      if (Number.isNaN(v)) return false;
      if (r.min !== undefined && v < r.min) return false;
      if (r.max !== undefined && v > r.max) return false;
    }
    return true;
  });
  const sort = q.get("sort") ?? "newest";
  const cmp: Record<string, (a: Product, b: Product) => number> = {
    newest: byDate("createdAt", -1) as never,
    oldest: byDate("createdAt", 1) as never,
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
    popular: (a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0),
    bestselling: (a, b) => (b.purchaseCount ?? 0) - (a.purchaseCount ?? 0),
  };
  items = [...items].sort(cmp[sort] ?? cmp.newest);
  const { page, limit } = pageParams(q);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return ok(items.slice((page - 1) * limit, page * limit).map((p) => decorateProduct(db, p)), { pagination: { total, page, totalPages } });
}

function productFilters(db: MockDb, q: Q): MockResponse {
  const cat = q.get("category");
  if (cat && !OID.test(cat)) return fail(400, '"category" باید شناسه معتبر باشد');
  const cats = cat ? new Set([cat, ...descendants(db, cat)]) : null;
  const prods = db.products.filter((p) => !cats || cats.has(p.categoryId as string));
  const prices = prods.map((p) => p.price);
  const opts = cat
    ? effectiveOptions(db, cat).filter((o) => o.isFilterable).map((o) => {
        if (o.type === "number") {
          const vs = prods.map((p) => Number(p.options[o.key])).filter((n) => !Number.isNaN(n));
          return { key: o.key, title: o.title, type: o.type, unit: o.unit, min: vs.length ? Math.min(...vs) : o.min, max: vs.length ? Math.max(...vs) : o.max };
        }
        const vals = o.type === "boolean" ? ["true", "false"] : (o.values ?? []);
        return {
          key: o.key, title: o.title, type: o.type, unit: o.unit,
          values: vals.map((v) => ({
            value: v,
            count: prods.filter((p) => {
              const pv = p.options[o.key];
              return Array.isArray(pv) ? pv.map(String).includes(v) : String(pv) === v;
            }).length,
          })),
        };
      })
    : [];
  return ok({
    priceRange: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    stock: { inStock: prods.filter((p) => p.stock > 0).length, outOfStock: prods.filter((p) => p.stock <= 0).length },
    total: prods.length,
    options: opts,
  });
}

function createProduct(db: MockDb, b: Record<string, unknown>): MockResponse {
  const e = validateProduct(db, b);
  if (e.length) return fail(400, e.join(" | "));
  const title = String(b.title).trim();
  let slug = slugify(title);
  if (db.products.some((p) => p.slug === slug)) slug = `${slug}-${Math.floor(Math.random() * 900 + 100)}`;
  const p: Product = {
    _id: newOid(), title, slug, previousSlugs: [], description: String(b.description), price: b.price as number, stock: (b.stock as number) ?? 0,
    categoryId: b.categoryId as string, images: (b.images as string[]) ?? [], tags: (b.tags as string[]) ?? [], options: (b.options as Record<string, unknown>) ?? {},
    metaTitle: (b.metaTitle as string) ?? "", metaDescription: (b.metaDescription as string) ?? "", canonicalUrl: (b.canonicalUrl as string) ?? "",
    viewCount: 0, purchaseCount: 0, averageRating: 0, reviewCount: 0, createdAt: new Date().toISOString(),
  };
  db.products.push(p);
  return created(decorateProduct(db, p), "محصول با موفقیت ایجاد شد");
}

function updateProduct(db: MockDb, id: string, b: Record<string, unknown>): MockResponse {
  const p = db.products.find((x) => x._id === id);
  if (!p) return fail(404, "محصول یافت نشد");
  const e = validateProduct(db, b, p);
  if (e.length) return fail(400, e.join(" | "));
  if (b.title !== undefined && String(b.title).trim() !== p.title) {
    const ns = slugify(String(b.title));
    if (ns !== p.slug) { p.previousSlugs = [...(p.previousSlugs ?? []), p.slug]; p.slug = ns; }
  }
  Object.assign(p, b);
  return ok(decorateProduct(db, p), {}, "محصول بروزرسانی شد");
}

function bulkCreateProducts(db: MockDb, body: Body): MockResponse {
  if (!Array.isArray(body) || body.length < 1 || body.length > 100) return fail(400, "بدنه درخواست باید آرایه‌ای از ۱ تا ۱۰۰ محصول باشد");
  const errs: string[] = [];
  const seen = new Set<string>();
  body.forEach((row, i) => {
    const label = `ردیف ${i + 1} («${String(row.title ?? "")}»)`;
    for (const e of validateProduct(db, row)) errs.push(`${label}: ${e}`);
    const k = norm(String(row.title ?? "").trim());
    if (seen.has(k)) errs.push(`${label}: این محصول در همین درخواست تکراری است`);
    seen.add(k);
  });
  if (errs.length) return fail(400, errs.join(" | "));
  const out = body.map((row) => (createProduct(db, row).body as { data: Product }).data);
  return created(out, `${out.length.toLocaleString("fa-IR")} محصول ایجاد شد`);
}

function decorateOrder(db: MockDb, o: Order, full = false): Order {
  const u = db.users.find((x) => x._id === o.userId);
  const base: Order = { ...o, user: u ? { ...uref(u)!, address: u.address } : null };
  if (full) {
    base.items = db.orderItems.filter((i) => i.orderId === o.id);
    base.payments = db.payments.filter((p) => p.orderId === o.id).sort((a, b) => a.id - b.id);
  }
  return base;
}

function listOrders(db: MockDb, q: Q): MockResponse {
  const errs = [
    ...rangeErrors(q, [["minAmount", "maxAmount", "number"], ["createdFrom", "createdTo", "date"], ["paidFrom", "paidTo", "date"]]),
    ...objIdErrors(q, ["userId"]),
  ];
  if (errs.length) return fail(400, errs.join(" | "));
  const f = (k: string) => q.get(k);
  const hasDisc = boolParam(q, "hasDiscount");
  const s = norm(f("search")).replace(/^#/, "");
  let items = db.orders.filter((o) => {
    if (f("status") && o.status !== f("status")) return false;
    if (f("paymentStatus") && o.paymentStatus !== f("paymentStatus")) return false;
    if (f("shippingType") && o.shippingType !== f("shippingType")) return false;
    if (hasDisc === true && !o.discountCode) return false;
    if (hasDisc === false && o.discountCode) return false;
    if (f("discountCode") && norm(o.discountCode) !== norm(f("discountCode"))) return false;
    if (f("userId") && o.userId !== f("userId")) return false;
    if (f("minAmount") && o.finalAmount < Number(f("minAmount"))) return false;
    if (f("maxAmount") && o.finalAmount > Number(f("maxAmount"))) return false;
    if (s && !(String(o.id) === s || norm(o.refId).includes(s) || norm(o.authority).includes(s) || norm(o.discountCode).includes(s))) return false;
    if (!dateIn(o.createdAt, q, "createdFrom", "createdTo")) return false;
    if (!dateIn(o.paidAt, q, "paidFrom", "paidTo")) return false;
    return true;
  });
  const sort = f("sort") ?? "newest";
  items = [...items].sort(
    sort === "oldest" ? byDate("createdAt", 1) as never
    : sort === "amount_desc" ? ((a: Order, b: Order) => b.finalAmount - a.finalAmount) as never
    : sort === "amount_asc" ? ((a: Order, b: Order) => a.finalAmount - b.finalAmount) as never
    : byDate("createdAt", -1) as never,
  );
  const { data, pagination } = paginate(items.map((o) => decorateOrder(db, o)), q);
  return ok(data, { pagination });
}

function updateOrderStatus(db: MockDb, id: number, b: Record<string, unknown>): MockResponse {
  const o = db.orders.find((x) => x.id === id);
  if (!o) return fail(404, "سفارش یافت نشد");
  const next = b.status as string;
  const allowed: Record<string, string> = { pending: "cancelled", processing: "shipped", shipped: "delivered" };
  if (!["pending", "processing", "shipped", "delivered", "cancelled"].includes(next)) return fail(400, '"status" نامعتبر است');
  if (allowed[o.status] !== next) return fail(400, `تغییر وضعیت سفارش از «${o.status}» به «${next}» مجاز نیست`);
  if (next === "cancelled") {
    for (const it of db.orderItems.filter((i) => i.orderId === id)) {
      const p = db.products.find((x) => x._id === it.productId);
      if (p) p.stock += it.quantity;
    }
    if (o.discountCode) {
      const d = db.discounts.find((x) => x.code === o.discountCode);
      if (d && d.usedCount > 0) d.usedCount -= 1;
    }
    if (o.paymentStatus === "pending") o.paymentStatus = "failed";
  }
  o.status = next as Order["status"];
  return ok(decorateOrder(db, o, true), {}, "وضعیت سفارش بروزرسانی شد");
}

function listPayments(db: MockDb, q: Q): MockResponse {
  const errs = [...rangeErrors(q, [["minAmount", "maxAmount", "number"], ["createdFrom", "createdTo", "date"]]), ...objIdErrors(q, ["userId"])];
  if (q.get("orderId") && !/^[1-9]\d*$/.test(q.get("orderId") as string)) errs.push('"orderId" باید عدد صحیح مثبت باشد');
  if (errs.length) return fail(400, errs.join(" | "));
  const f = (k: string) => q.get(k);
  const s = norm(f("search"));
  let items = db.payments.filter((p) => {
    if (f("status") && p.status !== f("status")) return false;
    if (f("gateway") && p.gateway !== f("gateway")) return false;
    if (f("orderId") && p.orderId !== Number(f("orderId"))) return false;
    if (f("userId") && p.userId !== f("userId")) return false;
    if (f("minAmount") && p.amount < Number(f("minAmount"))) return false;
    if (f("maxAmount") && p.amount > Number(f("maxAmount"))) return false;
    if (s && !norm(p.authority).includes(s) && !norm(p.refId).includes(s)) return false;
    return dateIn(p.createdAt, q, "createdFrom", "createdTo");
  });
  const sort = f("sort") ?? "newest";
  items = [...items].sort(
    sort === "oldest" ? byDate("createdAt", 1) as never
    : sort === "amount_desc" ? ((a: { amount: number }, b: { amount: number }) => b.amount - a.amount) as never
    : sort === "amount_asc" ? ((a: { amount: number }, b: { amount: number }) => a.amount - b.amount) as never
    : byDate("createdAt", -1) as never,
  );
  const decorated = items.map((p) => {
    const o = db.orders.find((x) => x.id === p.orderId);
    return { ...p, Order: o ? { id: o.id, status: o.status, finalAmount: o.finalAmount } : null, user: uref(db.users.find((u) => u._id === p.userId)) };
  });
  const { data, pagination } = paginate(decorated, q);
  return ok(data, { pagination });
}

const isExpired = (d: Discount) => new Date(d.expiresAt).getTime() <= Date.now();
const isExhausted = (d: Discount) => d.maxUses != null && d.usedCount >= d.maxUses;
const discountOwner = (d: Discount) => (d.userId && typeof d.userId === "object" ? d.userId._id : (d.userId as string | null));

function listDiscounts(db: MockDb, q: Q): MockResponse {
  const errs = [...rangeErrors(q, [["createdFrom", "createdTo", "date"], ["expiresFrom", "expiresTo", "date"]]), ...objIdErrors(q, ["userId"])];
  if (q.get("userId") && q.get("forEveryone") === "true") errs.push('ارسال هم‌زمان "userId" و "forEveryone=true" مجاز نیست');
  if (errs.length) return fail(400, errs.join(" | "));
  const f = (k: string) => q.get(k);
  const s = norm(f("search"));
  const active = boolParam(q, "isActive");
  const expired = boolParam(q, "expired");
  const exhausted = boolParam(q, "exhausted");
  const everyone = boolParam(q, "forEveryone");
  let items = db.discounts.filter((d) => {
    if (s && !norm(d.code).includes(s)) return false;
    if (f("type") && d.type !== f("type")) return false;
    if (active !== null && d.isActive !== active) return false;
    if (expired !== null && isExpired(d) !== expired) return false;
    if (exhausted !== null && isExhausted(d) !== exhausted) return false;
    if (everyone === true && discountOwner(d)) return false;
    if (everyone === false && !discountOwner(d)) return false;
    if (f("userId") && discountOwner(d) !== f("userId")) return false;
    if (!dateIn(d.createdAt, q, "createdFrom", "createdTo")) return false;
    return dateIn(d.expiresAt, q, "expiresFrom", "expiresTo");
  });
  const sort = f("sort") ?? "newest";
  items = [...items].sort(
    sort === "oldest" ? byDate("createdAt", 1) as never
    : sort === "expires_asc" ? byDate("expiresAt", 1) as never
    : sort === "expires_desc" ? byDate("expiresAt", -1) as never
    : sort === "most_used" ? ((a: Discount, b: Discount) => b.usedCount - a.usedCount) as never
    : byDate("createdAt", -1) as never,
  );
  const { data, pagination } = paginate(items, q);
  return ok(data, { pagination });
}

function createDiscount(db: MockDb, b: Record<string, unknown>): MockResponse {
  const e: string[] = unknownFields(b, ["code", "type", "value", "maxDiscount", "minOrderAmount", "maxUses", "expiresAt", "isActive", "userId"]);
  const code = String(b.code ?? "");
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) e.push("کد تخفیف باید ۳ تا ۳۰ کاراکتر شامل حروف بزرگ انگلیسی، عدد، - یا _ باشد");
  if (b.type !== "percentage" && b.type !== "fixed") e.push('"type" باید percentage یا fixed باشد');
  const v = b.value as number;
  if (b.type === "percentage" && (typeof v !== "number" || v < 1 || v > 100)) e.push("مقدار درصد باید بین ۱ تا ۱۰۰ باشد");
  if (b.type === "fixed" && (!Number.isInteger(v) || v < 1)) e.push("مبلغ تخفیف ثابت باید عدد صحیح و حداقل ۱ تومان باشد");
  if (b.type === "fixed" && b.maxDiscount !== undefined) e.push('"maxDiscount" برای کدهای مبلغ ثابت مجاز نیست');
  if (b.type === "percentage" && b.maxDiscount !== undefined && b.maxDiscount !== null && (!Number.isInteger(b.maxDiscount) || (b.maxDiscount as number) < 1))
    e.push('"maxDiscount" باید عدد صحیح و حداقل ۱ باشد');
  if (b.minOrderAmount !== undefined && (!Number.isInteger(b.minOrderAmount) || (b.minOrderAmount as number) < 0)) e.push("حداقل مبلغ سفارش باید عدد صحیح نامنفی باشد");
  if (b.maxUses !== undefined && b.maxUses !== null && (!Number.isInteger(b.maxUses) || (b.maxUses as number) < 1)) e.push("حداکثر دفعات استفاده باید حداقل ۱ باشد");
  const exp = new Date(String(b.expiresAt ?? "")).getTime();
  if (Number.isNaN(exp)) e.push("تاریخ انقضا نامعتبر است");
  else if (exp <= Date.now()) e.push("تاریخ انقضا باید در آینده باشد");
  if (b.userId && (typeof b.userId !== "string" || !OID.test(b.userId))) e.push('"userId" باید شناسه معتبر باشد');
  if (e.length) return fail(400, e.join(" | "));
  if (db.discounts.some((d) => d.code === code)) return fail(409, `کد تخفیف «${code}» قبلاً ثبت شده است`);
  const owner = b.userId ? db.users.find((u) => u._id === b.userId) : undefined;
  if (b.userId && !owner) return fail(404, "کاربر انتخاب‌شده یافت نشد");
  const d: Discount = {
    _id: newOid(), code, type: b.type as Discount["type"], value: v, maxDiscount: b.type === "percentage" ? ((b.maxDiscount as number) ?? null) : null,
    minOrderAmount: (b.minOrderAmount as number) ?? 0, maxUses: (b.maxUses as number | null) ?? null, usedCount: 0,
    expiresAt: new Date(exp).toISOString(), isActive: (b.isActive as boolean) ?? true, userId: owner ? uref(owner) : null, createdAt: new Date().toISOString(),
  };
  db.discounts.push(d);
  return created(d, "کد تخفیف با موفقیت ایجاد شد");
}

function listReviews(db: MockDb, q: Q): MockResponse {
  const errs = [...rangeErrors(q, [["minRating", "maxRating", "number"], ["createdFrom", "createdTo", "date"]]), ...objIdErrors(q, ["productId", "userId"])];
  if (errs.length) return fail(400, errs.join(" | "));
  const f = (k: string) => q.get(k);
  const s = norm(f("search"));
  const verified = boolParam(q, "verified");
  const pid = (r: Review) => (r.productId && typeof r.productId === "object" ? r.productId._id : r.productId);
  const uid = (r: Review) => (r.userId && typeof r.userId === "object" ? r.userId._id : r.userId);
  let items = db.reviews.filter((r) => {
    if (f("status") && r.status !== f("status")) return false;
    if (f("productId") && pid(r) !== f("productId")) return false;
    if (f("userId") && uid(r) !== f("userId")) return false;
    if (f("minRating") && r.rating < Number(f("minRating"))) return false;
    if (f("maxRating") && r.rating > Number(f("maxRating"))) return false;
    if (verified !== null && r.isVerifiedPurchase !== verified) return false;
    if (s && !norm(r.comment).includes(s)) return false;
    return dateIn(r.createdAt, q, "createdFrom", "createdTo");
  });
  const sort = f("sort") ?? "newest";
  items = [...items].sort(
    sort === "oldest" ? byDate("createdAt", 1) as never
    : sort === "rating_desc" ? ((a: Review, b: Review) => b.rating - a.rating) as never
    : sort === "rating_asc" ? ((a: Review, b: Review) => a.rating - b.rating) as never
    : byDate("createdAt", -1) as never,
  );
  const { data, pagination } = paginate(items, q);
  return ok(data, { pagination });
}

function decorateTicket(db: MockDb, t: Ticket, full = false): Ticket {
  const msgs = db.messages.filter((m) => m.ticketId === t.id).sort((a, b) => a.id - b.id);
  const base: Ticket = {
    ...t,
    user: uref(db.users.find((u) => u._id === t.userId)),
    messageCount: msgs.length,
    unreadCount: msgs.filter((m) => m.senderRole === "user" && !m.isRead).length,
  };
  if (full) base.messages = msgs;
  return base;
}

function listTickets(db: MockDb, q: Q): MockResponse {
  const errs = [...rangeErrors(q, [["createdFrom", "createdTo", "date"]]), ...objIdErrors(q, ["userId"])];
  if (q.get("orderId") && !/^[1-9]\d*$/.test(q.get("orderId") as string)) errs.push('"orderId" باید عدد صحیح مثبت باشد');
  if (errs.length) return fail(400, errs.join(" | "));
  const f = (k: string) => q.get(k);
  const s = norm(f("search"));
  let items = db.tickets.filter((t) => {
    if (f("status") && t.status !== f("status")) return false;
    if (f("priority") && t.priority !== f("priority")) return false;
    if (f("category") && t.category !== f("category")) return false;
    if (f("userId") && t.userId !== f("userId")) return false;
    if (f("orderId") && t.orderId !== Number(f("orderId"))) return false;
    if (s && !norm(t.subject).includes(s)) return false;
    return dateIn(t.createdAt, q, "createdFrom", "createdTo");
  });
  const rank: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
  const sort = f("sort") ?? "updated";
  items = [...items].sort(
    sort === "newest" ? byDate("createdAt", -1) as never
    : sort === "oldest" ? byDate("createdAt", 1) as never
    : sort === "priority" ? ((a: Ticket, b: Ticket) => rank[b.priority] - rank[a.priority]) as never
    : byDate("updatedAt", -1) as never,
  );
  const { data, pagination } = paginate(items.map((t) => decorateTicket(db, t)), q);
  return ok(data, { pagination });
}

// ---------- router ----------
export function handleMock(method: string, path: string, q: Q, body: unknown): MockResponse {
  const db = getDb();
  const b = (body ?? {}) as Record<string, unknown>;
  const M = method.toUpperCase();
  const m = (re: RegExp) => path.match(re);
  let r: RegExpMatchArray | null;

  // System & SEO
  if (M === "GET" && path === "/api/health")
    return ok({ uptime: Math.round(performance.now() / 1000), timestamp: new Date().toISOString(), services: { mongodb: "connected", mysql: "connected", redis: "connected" } }, {}, "Server is healthy 🚀");
  if (M === "GET" && path === "/robots.txt")
    return { status: 200, text: "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /cart\nDisallow: /checkout\n\nSitemap: https://shop.example.ir/sitemap.xml\n" };
  if (M === "GET" && path === "/sitemap.xml") {
    const urls = [
      `  <url><loc>https://shop.example.ir/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
      ...db.categories.filter((c) => c.isActive).slice(0, 6).map((c) => `  <url><loc>https://shop.example.ir/category/${encodeURIComponent(c.slug ?? "")}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`),
      ...db.products.slice(0, 8).map((p) => `  <url><loc>https://shop.example.ir/products/${encodeURIComponent(p.slug)}</loc><lastmod>${p.createdAt.slice(0, 10)}</lastmod><priority>0.6</priority></url>`),
    ];
    return { status: 200, text: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n` };
  }

  // Auth
  if (M === "GET" && path === "/api/auth/me") return ok({ user: db.users.find((u) => u._id === db.currentAdminId) });
  if (M === "POST" && path === "/api/auth/login") return ok({ user: db.users.find((u) => u._id === db.currentAdminId), token: "demo-token" }, {}, "ورود موفق");
  if (M === "POST" && path === "/api/auth/logout") return ok(null, {}, "خروج موفق");
  // Admin self-service (profile page): real contract = PATCH /api/users/profile and PATCH /api/users/change-password.
  if (M === "PATCH" && path === "/api/users/profile") {
    const me = db.users.find((u) => u._id === db.currentAdminId);
    if (!me) return fail(404, "کاربر یافت نشد");
    const errs: string[] = [];
    if (typeof b.firstName === "string" && b.firstName.trim().length < 2) errs.push("نام باید حداقل ۲ کاراکتر باشد");
    if (typeof b.email === "string" && b.email && !/^\S+@\S+\.\S+$/.test(b.email)) errs.push("ایمیل معتبر نیست");
    const extra = Object.keys(b).filter((k) => !["firstName", "lastName", "email", "address", "avatar"].includes(k));
    if (extra.length) errs.push(`فیلد ${extra[0]} قابل ویرایش نیست.`);
    if (errs.length) return fail(400, errs.join(" | "));
    for (const k of ["firstName", "lastName", "email"] as const) {
      if (typeof b[k] === "string") (me as unknown as Record<string, unknown>)[k] = (b[k] as string).trim();
    }
    return ok(me, {}, "پروفایل بروزرسانی شد");
  }
  if (M === "PATCH" && path === "/api/users/change-password") {
    const errs: string[] = [];
    if (!b.currentPassword) errs.push("رمز عبور فعلی الزامی است");
    if (typeof b.newPassword !== "string" || b.newPassword.length < 6 || b.newPassword.length > 30) errs.push("رمز عبور جدید باید بین ۶ تا ۳۰ کاراکتر باشد");
    if (errs.length) return fail(400, errs.join(" | "));
    return ok({ token: "demo-token" }, {}, "رمز عبور با موفقیت تغییر کرد");
  }

  // Users
  if (M === "GET" && path === "/api/users/admin/all") return listUsers(db, q);
  if (M === "PATCH" && (r = m(/^\/api\/users\/admin\/([^/]+)\/toggle-status$/))) {
    const u = db.users.find((x) => x._id === r![1]);
    if (!u) return fail(404, "کاربر یافت نشد");
    if (u._id === db.currentAdminId) return fail(400, "نمی‌توانید حساب کاربری خودتان را مسدود کنید");
    u.isActive = !u.isActive;
    return ok(u, {}, u.isActive ? "حساب کاربر فعال شد" : "حساب کاربر مسدود شد");
  }

  // Interactions
  if (M === "GET" && path === "/api/interactions/top-products") {
    const limit = Math.min(50, Number(q.get("limit") ?? 10));
    const agg = new Map<string, { score: number; interactionCount: number }>();
    for (const it of db.interactions) {
      if (!it.productId) continue;
      const a = agg.get(it.productId._id) ?? { score: 0, interactionCount: 0 };
      a.score += it.weight;
      a.interactionCount += 1;
      agg.set(it.productId._id, a);
    }
    const data = [...agg.entries()]
      .map(([productId, a]) => {
        const p = db.products.find((x) => x._id === productId);
        return { productId, ...a, details: p ? { title: p.title, slug: p.slug, price: p.price, images: p.images } : undefined };
      })
      .filter((x) => x.details)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
    return ok(data);
  }
  if (M === "GET" && (r = m(/^\/api\/interactions\/admin\/user\/([^/]+)$/))) {
    if (!OID.test(r[1])) return fail(400, '"userId" باید شناسه معتبر باشد');
    const limit = Math.min(100, Number(q.get("limit") ?? 50));
    const data = db.interactions.filter((i) => i.userId === r![1]).sort(byDate("createdAt", -1) as never).slice(0, limit);
    return ok(data);
  }

  // Categories
  if (M === "GET" && path === "/api/categories/admin/all") return listCategoriesAdmin(db, q);
  if (M === "GET" && path === "/api/categories")
    return ok(db.categories.filter((c) => !c.parent && c.isActive).sort((a, b) => a.order - b.order).map((c) => decorateCategory(db, c)));
  if (M === "POST" && path === "/api/categories/bulk") return bulkCreateCategories(db, body as Body);
  if (M === "DELETE" && path === "/api/categories/bulk")
    return bulkDelete(q, {
      module: "categories", label: "دسته‌بندی", items: db.categories, idOf: (c) => c._id, titleOf: (c) => c.title, allFilters: [],
      matchAll: () => true,
      canDelete: (c, deleting) => categoryDeleteReason(db, c._id, deleting),
      sortForDelete: (a, b) => depth(db, b._id) - depth(db, a._id),
      remove: (ids) => { db.categories = db.categories.filter((c) => !ids.has(c._id)); db.options = db.options.filter((o) => !ids.has(o.category as string)); },
    });
  if (M === "GET" && (r = m(/^\/api\/categories\/([^/]+)\/children$/)))
    return ok(db.categories.filter((c) => c.parent === r![1] && c.isActive).sort((a, b) => a.order - b.order).map((c) => decorateCategory(db, c)));
  if (M === "POST" && path === "/api/categories") return createCategory(db, b);
  if ((r = m(/^\/api\/categories\/([^/]+)$/))) {
    const id = r[1];
    if (!OID.test(id)) return fail(400, "شناسه دسته‌بندی نامعتبر است");
    if (M === "GET") { const c = catById(db, id); return c ? ok(decorateCategory(db, c)) : fail(404, "دسته‌بندی یافت نشد"); }
    if (M === "PUT") return updateCategory(db, id, b);
    if (M === "DELETE") {
      if (!catById(db, id)) return fail(404, "دسته‌بندی یافت نشد");
      const reason = categoryDeleteReason(db, id);
      if (reason) return fail(409, `امکان حذف وجود ندارد؛ ${reason}`);
      db.categories = db.categories.filter((c) => c._id !== id);
      db.options = db.options.filter((o) => o.category !== id);
      return noContent();
    }
  }

  // Options
  if (M === "GET" && path === "/api/options") return listOptions(db, q);
  if (M === "POST" && path === "/api/options/bulk") return bulkCreateOptions(db, body as Body);
  if (M === "DELETE" && path === "/api/options/bulk")
    return bulkDelete(q, {
      module: "options", label: "ویژگی", items: db.options, idOf: (o) => o._id, titleOf: (o) => `${o.title} (${o.key})`, allFilters: ["category"],
      matchAll: (o, qq) => { const c = qq.get("category"); if (c && !OID.test(c)) return '"category" باید شناسه معتبر باشد'; return !c || o.category === c; },
      canDelete: (o) => (optionUsage(db, o).length ? `این ویژگی روی ${optionUsage(db, o).length.toLocaleString("fa-IR")} محصول استفاده شده است` : null),
      remove: (ids) => { db.options = db.options.filter((o) => !ids.has(o._id)); },
    });
  if (M === "GET" && (r = m(/^\/api\/options\/category\/([^/]+)$/))) {
    if (!OID.test(r[1])) return fail(400, "شناسه دسته‌بندی نامعتبر است");
    if (!catById(db, r[1])) return fail(404, "دسته‌بندی یافت نشد");
    return ok(effectiveOptions(db, r[1]));
  }
  if (M === "POST" && path === "/api/options") return createOption(db, b);
  if ((r = m(/^\/api\/options\/([^/]+)$/))) {
    const id = r[1];
    if (!OID.test(id)) return fail(400, "شناسه ویژگی نامعتبر است");
    if (M === "PUT") return updateOption(db, id, b);
    if (M === "DELETE") {
      const o = db.options.find((x) => x._id === id);
      if (!o) return fail(404, "ویژگی یافت نشد");
      const n = optionUsage(db, o).length;
      if (n) return fail(409, `امکان حذف وجود ندارد؛ این ویژگی روی ${n.toLocaleString("fa-IR")} محصول استفاده شده است`);
      db.options = db.options.filter((x) => x._id !== id);
      return noContent();
    }
  }

  // Products
  if (M === "GET" && path === "/api/products") return listProducts(db, q);
  if (M === "GET" && path === "/api/products/filters") return productFilters(db, q);
  if (M === "POST" && path === "/api/products/bulk") return bulkCreateProducts(db, body as Body);
  if (M === "DELETE" && path === "/api/products/bulk")
    return bulkDelete(q, {
      module: "products", label: "محصول", items: db.products, idOf: (p) => p._id, titleOf: (p) => p.title, allFilters: ["category"],
      matchAll: (p, qq) => {
        const c = qq.get("category");
        if (c && !OID.test(c)) return '"category" باید شناسه معتبر باشد';
        return !c || [c, ...descendants(db, c)].includes(p.categoryId as string);
      },
      remove: (ids) => {
        db.products = db.products.filter((p) => !ids.has(p._id));
        db.reviews = db.reviews.filter((rv) => !ids.has(typeof rv.productId === "object" && rv.productId ? rv.productId._id : String(rv.productId)));
        db.interactions = db.interactions.filter((i) => !i.productId || !ids.has(i.productId._id));
      },
    });
  if (M === "POST" && path === "/api/products") return createProduct(db, b);
  if ((r = m(/^\/api\/products\/([^/]+)$/))) {
    const id = r[1];
    if (!OID.test(id)) return fail(400, "شناسه محصول نامعتبر است");
    if (M === "GET") { const p = db.products.find((x) => x._id === id); return p ? ok(decorateProduct(db, p)) : fail(404, "محصول یافت نشد"); }
    if (M === "PUT") return updateProduct(db, id, b);
    if (M === "DELETE") {
      if (!db.products.some((x) => x._id === id)) return fail(404, "محصول یافت نشد");
      db.products = db.products.filter((x) => x._id !== id);
      db.reviews = db.reviews.filter((rv) => (typeof rv.productId === "object" && rv.productId ? rv.productId._id : rv.productId) !== id);
      db.interactions = db.interactions.filter((i) => i.productId?._id !== id);
      return noContent();
    }
  }

  // Orders
  if (M === "GET" && path === "/api/orders/admin/all") return listOrders(db, q);
  if ((r = m(/^\/api\/orders\/admin\/(\d+)$/)) && M === "GET") {
    const o = db.orders.find((x) => x.id === Number(r![1]));
    return o ? ok(decorateOrder(db, o, true)) : fail(404, "سفارش یافت نشد");
  }
  if ((r = m(/^\/api\/orders\/admin\/(\d+)\/status$/)) && M === "PATCH") return updateOrderStatus(db, Number(r[1]), b);

  // Payments
  if (M === "GET" && path === "/api/payment/admin/all") return listPayments(db, q);

  // Discounts
  if (M === "GET" && path === "/api/discounts") return listDiscounts(db, q);
  if (M === "POST" && path === "/api/discounts") return createDiscount(db, b);
  if (M === "DELETE" && path === "/api/discounts/bulk")
    return bulkDelete(q, {
      module: "discounts", label: "کد تخفیف", items: db.discounts, idOf: (d) => d._id, titleOf: (d) => d.code, allFilters: ["expired"],
      matchAll: (d, qq) => { const e = boolParam(qq, "expired"); return e === null || isExpired(d) === e; },
      remove: (ids) => { db.discounts = db.discounts.filter((d) => !ids.has(d._id)); },
    });
  if ((r = m(/^\/api\/discounts\/([^/]+)\/toggle$/)) && M === "PATCH") {
    const d = db.discounts.find((x) => x._id === r![1]);
    if (!d) return fail(404, "کد تخفیف یافت نشد");
    d.isActive = !d.isActive;
    return ok(d, {}, d.isActive ? "کد تخفیف فعال شد" : "کد تخفیف غیرفعال شد");
  }
  if ((r = m(/^\/api\/discounts\/([^/]+)$/)) && M === "DELETE") {
    if (!db.discounts.some((x) => x._id === r![1])) return fail(404, "کد تخفیف یافت نشد");
    db.discounts = db.discounts.filter((x) => x._id !== r![1]);
    return noContent();
  }

  // Reviews
  if (M === "GET" && path === "/api/reviews/admin/all") return listReviews(db, q);
  if (M === "DELETE" && path === "/api/reviews/bulk")
    return bulkDelete(q, {
      module: "reviews", label: "نظر", items: db.reviews, idOf: (rv) => rv._id,
      titleOf: (rv) => `${typeof rv.productId === "object" && rv.productId ? rv.productId.title : "محصول"} — ${rv.comment.slice(0, 40)}…`,
      allFilters: ["status", "productId"],
      matchAll: (rv, qq) => {
        const st = qq.get("status");
        const pid = qq.get("productId");
        if (st && !["pending", "approved", "rejected"].includes(st)) return '"status" نامعتبر است';
        if (pid && !OID.test(pid)) return '"productId" باید شناسه معتبر باشد';
        if (st && rv.status !== st) return false;
        if (pid && (typeof rv.productId === "object" && rv.productId ? rv.productId._id : rv.productId) !== pid) return false;
        return true;
      },
      remove: (ids) => { db.reviews = db.reviews.filter((rv) => !ids.has(rv._id)); },
    });
  if ((r = m(/^\/api\/reviews\/([^/]+)\/status$/)) && M === "PATCH") {
    const extra = Object.keys(b).filter((k) => k !== "status");
    if (extra.length) return fail(400, extra.map((k) => `فیلد "${k}" مجاز نیست`).join(" | "));
    if (!["pending", "approved", "rejected"].includes(String(b.status))) return fail(400, '"status" باید pending، approved یا rejected باشد');
    const rv = db.reviews.find((x) => x._id === r![1]);
    if (!rv) return fail(404, "نظر یافت نشد");
    rv.status = b.status as Review["status"];
    return ok(rv, {}, "وضعیت نظر بروزرسانی شد");
  }
  if ((r = m(/^\/api\/reviews\/([^/]+)$/)) && M === "DELETE") {
    if (!db.reviews.some((x) => x._id === r![1])) return fail(404, "نظر یافت نشد");
    db.reviews = db.reviews.filter((x) => x._id !== r![1]);
    return noContent();
  }

  // Support
  if (M === "GET" && path === "/api/support/admin/all") return listTickets(db, q);
  if ((r = m(/^\/api\/support\/admin\/(\d+)$/)) && M === "GET") {
    const t = db.tickets.find((x) => x.id === Number(r![1]));
    if (!t) return fail(404, "تیکت یافت نشد");
    const res = decorateTicket(db, t, true);
    for (const msg of db.messages) if (msg.ticketId === t.id && msg.senderRole === "user") msg.isRead = true;
    return ok(res);
  }
  if ((r = m(/^\/api\/support\/admin\/(\d+)\/reply$/)) && M === "POST") {
    const t = db.tickets.find((x) => x.id === Number(r![1]));
    if (!t) return fail(404, "تیکت یافت نشد");
    if (t.status === "closed") return fail(400, "امکان پاسخ به تیکت بسته‌شده وجود ندارد");
    const text = String(b.text ?? "").trim();
    if (text.length < 1 || text.length > 5000) return fail(400, "متن پاسخ باید بین ۱ تا ۵۰۰۰ کاراکتر باشد");
    const msg = { id: db.seq.message++, ticketId: t.id, senderId: db.currentAdminId, senderRole: "admin" as const, text, isRead: false, createdAt: new Date().toISOString() };
    db.messages.push(msg);
    t.status = "answered";
    t.updatedAt = msg.createdAt;
    return created(msg, "پاسخ ارسال شد");
  }
  if ((r = m(/^\/api\/support\/admin\/(\d+)\/close$/)) && M === "PATCH") {
    const t = db.tickets.find((x) => x.id === Number(r![1]));
    if (!t) return fail(404, "تیکت یافت نشد");
    if (t.status === "closed") return fail(400, "این تیکت قبلاً بسته شده است");
    t.status = "closed";
    t.closedAt = new Date().toISOString();
    t.updatedAt = t.closedAt;
    return ok(decorateTicket(db, t, true), {}, "تیکت بسته شد");
  }

  return fail(404, `مسیر ${M} ${path} یافت نشد`);
}
