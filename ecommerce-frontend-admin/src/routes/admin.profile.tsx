import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, CheckCircle2, Clock, Crown, Eye, EyeOff, KeyRound, LogOut, Mail, MonitorSmartphone, Phone, Save, ShieldCheck, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, PageHeader, Panel, Spinner } from "@/components/admin/common";
import { Pill } from "@/components/admin/DataTable";
import { Field } from "@/components/admin/fields";
import { useAdminLogout, useCurrentAdmin, useInvalidateAdmin } from "@/components/admin/hooks";
import { ErrorBullets, toastError, toastSuccess } from "@/components/admin/notify";
import { api, errorMessages, setToken } from "@/lib/admin/api";
import { faDigits, formatDate, formatPhone, fullName } from "@/lib/admin/format";

export const Route = createFileRoute("/admin/profile")({
  head: () => ({
    meta: [
      { title: "حساب کاربری مدیر | پنل ادمین زرین‌شاپ" },
      { name: "description", content: "مشاهده و ویرایش اطلاعات حساب مدیر، تغییر رمز عبور و وضعیت امنیت حساب." },
      { property: "og:title", content: "حساب کاربری مدیر | پنل ادمین زرین‌شاپ" },
      { property: "og:description", content: "مشاهده و ویرایش اطلاعات حساب مدیر، تغییر رمز عبور و وضعیت امنیت حساب." },
    ],
  }),
  component: ProfilePage,
});

// Real backend contract: PATCH /api/users/profile {firstName,lastName,email,address,avatar}
// and PATCH /api/users/change-password {currentPassword,newPassword} → returns a fresh token.
const PROFILE_ENDPOINT = "/api/users/profile";
const PASSWORD_ENDPOINT = "/api/users/change-password";

const PERMISSIONS = ["مدیریت محصولات و دسته‌بندی‌ها", "پیگیری و مدیریت سفارش‌ها", "مدیریت کاربران و دسترسی‌ها", "بررسی نظرات و تیکت‌های پشتیبانی", "مدیریت کدهای تخفیف", "مشاهده تراکنش‌های مالی"];

function ProfilePage() {
  const admin = useCurrentAdmin();
  const logout = useAdminLogout();
  return (
    <div className="space-y-5 animate-fade-up">
      <PageHeader title="حساب کاربری و تنظیمات مدیریت" description="اطلاعات حساب، امنیت و دسترسی‌های شما" icon={<UserCog className="h-5 w-5" />} />
      <HeroCard />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <InfoCard />
          <SecurityCard />
        </div>
        <SummaryCard onLogout={logout} role={admin?.role} />
      </div>
    </div>
  );
}

function HeroCard() {
  const admin = useCurrentAdmin();
  return (
    <section className="relative overflow-hidden rounded-2xl bg-navy-gradient p-5 text-navy-foreground shadow-elegant sm:p-7">
      {/* decorative pattern */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: "radial-gradient(circle at 1px 1px, var(--gold) 1px, transparent 0)", backgroundSize: "22px 22px" }}
      />
      <div className="relative flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-right">
        <div className="rounded-full p-1 ring-2 ring-gold/60">
          <Avatar user={admin} size="xl" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <h2 className="text-xl font-extrabold sm:text-2xl">{fullName(admin)}</h2>
            <Pill tone="gold">
              <Crown className="h-3.5 w-3.5" /> مدیر ارشد سیستم
            </Pill>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-semibold text-success-soft">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              حساب فعال
            </span>
          </div>
          {admin?.displayTitle && <p className="mt-1 text-sm text-navy-muted">{admin.displayTitle}</p>}
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
            <HeroItem icon={Mail} label="ایمیل">
              <span dir="ltr" className="inline-block max-w-full truncate">{admin?.email ?? "—"}</span>
            </HeroItem>
            <HeroItem icon={Phone} label="شماره موبایل">{formatPhone(admin?.phoneNumber)}</HeroItem>
            <HeroItem icon={Clock} label="آخرین ورود">{formatDate(admin?.lastLogin)}</HeroItem>
          </dl>
        </div>
      </div>
    </section>
  );
}

function HeroItem({ icon: Icon, label, children }: { icon: typeof Mail; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-xl bg-white/5 px-3 py-2 sm:justify-start">
      <Icon className="h-4 w-4 shrink-0 text-gold" />
      <div className="min-w-0 text-right">
        <dt className="text-[11px] text-navy-muted">{label}</dt>
        <dd className="truncate font-semibold">{children}</dd>
      </div>
    </div>
  );
}

function InfoCard() {
  const admin = useCurrentAdmin();
  const invalidate = useInvalidateAdmin();
  const [v, setV] = useState({ fullName: "", email: "", phoneNumber: "", displayTitle: "" });
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!admin) return;
    setV({
      fullName: `${admin.firstName ?? ""} ${admin.lastName ?? ""}`.trim(),
      email: admin.email ?? "",
      phoneNumber: admin.phoneNumber ?? "",
      displayTitle: admin.displayTitle ?? "",
    });
  }, [admin?._id, admin?.firstName, admin?.lastName, admin?.email, admin?.phoneNumber, admin?.displayTitle]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof typeof v, val: string) => setV((s) => ({ ...s, [k]: val }));
  const local: string[] = [];
  if (v.fullName.trim().length < 2) local.push("نام و نام خانوادگی را وارد کنید");
  if (v.email && !/^\S+@\S+\.\S+$/.test(v.email.trim())) local.push("ایمیل معتبر نیست");

  async function save() {
    setErrors([]);
    const [first, ...rest] = v.fullName.trim().split(/\s+/);
    setSaving(true);
    try {
      // شماره موبایل و عنوان نمایشی در بک‌اند قابل ویرایش نیستند و ارسال نمی‌شوند.
      const res = await api.patch(PROFILE_ENDPOINT, {
        firstName: first,
        lastName: rest.join(" "),
        email: v.email.trim(),
      });
      toastSuccess(res.message || "اطلاعات حساب ذخیره شد");
      await invalidate();
    } catch (e) {
      setErrors(errorMessages(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel className="rounded-2xl">
      <CardHead icon={UserCog} title="اطلاعات حساب مدیریت" subtitle="نام، راه‌های ارتباطی و عنوان نمایشی شما" />
      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
        <Field label="نام و نام خانوادگی" required className="sm:col-span-2">
          <Input value={v.fullName} onChange={(e) => set("fullName", e.target.value)} autoComplete="name" />
        </Field>
        <Field label="ایمیل" required hint="برای ورود و اطلاع‌رسانی‌های مهم استفاده می‌شود">
          <Input type="email" dir="ltr" value={v.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" />
        </Field>
        <Field label="شماره موبایل" hint="شماره موبایل قابل ویرایش نیست">
          <Input dir="ltr" value={v.phoneNumber} readOnly disabled />
        </Field>
        {(errors.length > 0 || local.length > 0) && (
          <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger-strong sm:col-span-2">
            <ErrorBullets messages={[...local, ...errors]} />
          </div>
        )}
        <div className="sm:col-span-2">
          <Button variant="gold" className="h-11 w-full rounded-xl sm:w-auto sm:px-8" disabled={saving || local.length > 0} onClick={save}>
            {saving ? <Spinner /> : <Save />} ذخیره تغییرات
          </Button>
        </div>
      </div>
    </Panel>
  );
}

function PasswordInput({ value, onChange, autoComplete }: { value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input type={show ? "text" : "password"} dir="ltr" value={value} autoComplete={autoComplete} className="pe-11 text-right" onChange={(e) => onChange(e.target.value)} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute end-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        aria-label={show ? "پنهان کردن رمز" : "نمایش رمز"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function SecurityCard() {
  const admin = useCurrentAdmin();
  const [v, setV] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof v, val: string) => setV((s) => ({ ...s, [k]: val }));

  const local: string[] = [];
  if (v.next && (v.next.length < 8 || v.next.length > 30)) local.push("رمز عبور جدید باید بین ۸ تا ۳۰ کاراکتر باشد");
  if (v.confirm && v.next !== v.confirm) local.push("تکرار رمز عبور با رمز جدید یکسان نیست");

  async function submit() {
    setErrors([]);
    setSaving(true);
    try {
      const res = await api.patch<{ token?: string }>(PASSWORD_ENDPOINT, { currentPassword: v.current, newPassword: v.next });
      // بک‌اند بعد از تغییر رمز همهٔ توکن‌های قبلی را باطل می‌کند؛ توکن تازه را ذخیره کن تا نشست قطع نشود.
      if (res.data?.token) setToken(res.data.token);
      toastSuccess(res.message || "رمز عبور تغییر کرد");
      setV({ current: "", next: "", confirm: "" });
    } catch (e) {
      toastError(e, "تغییر رمز عبور انجام نشد");
      setErrors(errorMessages(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel className="rounded-2xl">
      <CardHead icon={ShieldCheck} title="امنیت و تغییر رمز عبور" subtitle="رمز عبور قوی انتخاب کنید و وضعیت نشست‌های خود را ببینید" />
      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
        <Field label="رمز عبور فعلی" required className="sm:col-span-2">
          <PasswordInput value={v.current} onChange={(x) => set("current", x)} autoComplete="current-password" />
        </Field>
        <Field label="رمز عبور جدید" required hint="حداقل ۸ کاراکتر؛ ترکیب حروف و عدد توصیه می‌شود">
          <PasswordInput value={v.next} onChange={(x) => set("next", x)} autoComplete="new-password" />
        </Field>
        <Field label="تکرار رمز عبور جدید" required>
          <PasswordInput value={v.confirm} onChange={(x) => set("confirm", x)} autoComplete="new-password" />
        </Field>
        {(errors.length > 0 || local.length > 0) && (
          <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger-strong sm:col-span-2">
            <ErrorBullets messages={[...local, ...errors.filter((e) => !local.includes(e))]} />
          </div>
        )}
        <div className="sm:col-span-2">
          <Button variant="navy" className="h-11 w-full rounded-xl sm:w-auto sm:px-8" disabled={saving || !v.current || v.next.length < 8 || v.next.length > 30 || v.next !== v.confirm} onClick={submit}>
            {saving ? <Spinner /> : <KeyRound />} تغییر رمز عبور
          </Button>
        </div>

        <div className="grid gap-3 border-t pt-4 sm:col-span-2 sm:grid-cols-2">
          <StatusTile icon={MonitorSmartphone} title="نشست فعلی" value={<Pill tone="success">فعال</Pill>} note={`آخرین ورود: ${formatDate(admin?.lastLogin)}`} />
          <StatusTile icon={ShieldCheck} title="تأیید دو مرحله‌ای" value={<Pill tone="neutral">به‌زودی</Pill>} note="این امکان هنوز در پنل فعال نشده است" />
        </div>
      </div>
    </Panel>
  );
}

function StatusTile({ icon: Icon, title, value, note }: { icon: typeof Mail; title: string; value: React.ReactNode; note: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-muted/40 p-3 text-right">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">{title}</span>
          {value}
        </div>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{note}</p>
      </div>
    </div>
  );
}

function SummaryCard({ onLogout, role }: { onLogout?: () => void; role?: string }) {
  return (
    <Panel className="h-fit rounded-2xl">
      <CardHead icon={BadgeCheck} title="خلاصه حساب و دسترسی‌ها" subtitle={role === "admin" ? "نقش: مدیر" : undefined} />
      <div className="space-y-4 p-4 sm:p-5">
        <ul className="space-y-2.5">
          {PERMISSIONS.map((p) => (
            <li key={p} className="flex items-start gap-2 text-sm">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <p className="rounded-xl bg-muted/50 p-3 text-xs leading-6 text-muted-foreground">
          شما به <b className="text-foreground">{faDigits(PERMISSIONS.length)}</b> بخش مدیریتی فروشگاه دسترسی کامل دارید.
        </p>
        <Button variant="soft-danger" className="h-11 w-full rounded-xl font-semibold" onClick={onLogout} disabled={!onLogout}>
          <LogOut /> خروج از حساب
        </Button>
      </div>
    </Panel>
  );
}

function CardHead({ icon: Icon, title, subtitle }: { icon: typeof Mail; title: string; subtitle?: string }) {
  return (
    <div className="flex items-center gap-3 border-b bg-muted/30 px-4 py-3.5 text-right sm:px-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-gold">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <h2 className="font-extrabold">{title}</h2>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
    </div>
  );
}
