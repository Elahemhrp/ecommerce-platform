import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { InfoBox, PageTitle, fieldCls } from "@/components/shop/account";
import { FieldLabel, Panel, Skel, StatusBadge } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { faDigits, jdate } from "@/lib/format";
import { toastErr, type User } from "@/lib/hooks";

export const Route = createFileRoute("/dashboard/profile")({ component: Profile });

function Profile() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["profile"], queryFn: async () => (await api<User>("GET", "/api/users/profile")).data! });
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", address: "" });
  const [busy, setBusy] = useState(false);
  const u = q.data;
  useEffect(() => { if (u) setF({ firstName: u.firstName || "", lastName: u.lastName || "", email: u.email || "", address: u.address || "" }); }, [u]);

  const patch = async (body: Record<string, unknown>) => {
    if (!Object.keys(body).length) { toast.error("حداقل یک فیلد را تغییر دهید."); return; }
    setBusy(true);
    try {
      const r = await api<User>("PATCH", "/api/users/profile", { body });
      qc.setQueryData(["profile"], r.data); qc.setQueryData(["me"], r.data); toast.success(r.message || "ذخیره شد");
    } catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  const save = () => {
    if (!u) return;
    const body: any = {};
    (Object.keys(f) as (keyof typeof f)[]).forEach((k) => { if (f[k].trim() !== ((u as any)[k] || "")) body[k] = f[k].trim(); });
    const errs: string[] = [];
    for (const k of ["firstName", "lastName"] as const) if (body[k] && ((body[k] as string).length < 2 || (body[k] as string).length > 50)) errs.push(`${k === "firstName" ? "نام" : "نام خانوادگی"} باید بین ۲ تا ۵۰ کاراکتر باشد.`);
    if (body.email && !/^\S+@\S+\.\S+$/.test(body.email as string)) errs.push("فرمت ایمیل نامعتبر است.");
    if (errs.length) { errs.forEach((m) => toast.error(m)); return; }
    patch(body);
  };

  if (!u) return <Skel className="h-96" />;
  return (
    <div dir="rtl" className="space-y-6 text-right">
      <PageTitle title="پروفایل من" />

      <Panel title="اطلاعات حساب">
        {/* Role row intentionally removed; each fact sits in its own rounded box (label right, value left). */}
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InfoBox label="شماره موبایل"><span dir="ltr" className="inline-block tabular-nums">{faDigits(u.phoneNumber)}</span></InfoBox>
          <InfoBox label="وضعیت حساب">{u.isActive ? <StatusBadge s="success" label="فعال" /> : <StatusBadge s="failed" label="مسدود" />}</InfoBox>
          <InfoBox label="آخرین ورود">{jdate(u.lastLogin)}</InfoBox>
          <InfoBox label="تاریخ عضویت">{jdate(u.createdAt)}</InfoBox>
        </dl>
      </Panel>

      <Panel title="ویرایش پروفایل">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FieldLabel label="نام"><Input className={fieldCls} value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} maxLength={50} autoComplete="given-name" /></FieldLabel>
          <FieldLabel label="نام خانوادگی"><Input className={fieldCls} value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} maxLength={50} autoComplete="family-name" /></FieldLabel>
          <div className="md:col-span-2"><FieldLabel label="ایمیل"><Input className={fieldCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} dir="ltr" inputMode="email" autoComplete="email" placeholder="name@example.com" /></FieldLabel></div>
          <div className="md:col-span-2"><FieldLabel label="آدرس" hint={`${faDigits(f.address.length)}/${faDigits(500)}`}><Textarea className="rounded-2xl text-right" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} maxLength={500} rows={3} /></FieldLabel></div>
        </div>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button variant="gold" className="min-h-[44px] rounded-xl" disabled={busy} onClick={save}>ذخیره تغییرات</Button>
          <Button variant="outline" className="min-h-[44px] rounded-xl" disabled={busy || !u.email} onClick={() => patch({ email: null })}><Trash2 /> حذف ایمیل</Button>
          <Button variant="outline" className="min-h-[44px] rounded-xl" disabled={busy || !u.address} onClick={() => patch({ address: null })}><Trash2 /> حذف آدرس</Button>
        </div>
      </Panel>
    </div>
  );
}
