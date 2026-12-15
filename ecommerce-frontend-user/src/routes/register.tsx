import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { seoHead, titles } from "@/lib/seo";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthShell, mmss, useOtpTimer } from "@/components/shop/AuthBits";
import { FieldLabel } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { normalizePhone, toEnDigits } from "@/lib/format";
import { showDevOtp, toastErr, useAuth, type User } from "@/lib/hooks";

export const Route = createFileRoute("/register")({
  head: () => seoHead({
    title: titles.page("ثبت‌نام"),
    description: "ثبت‌نام در زرین‌شاپ.",
    path: "/register",
    noindex: true,
  }),
  component: Register,
});

function Register() {
  const { signIn } = useAuth();
  const nav = useNavigate();
  const timer = useOtpTimer();
  const [f, setF] = useState({ phoneNumber: "", otp: "", password: "", firstName: "", lastName: "", email: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: k === "otp" ? toEnDigits(e.target.value).replace(/\D/g, "").slice(0, 5) : e.target.value });

  const send = async () => {
    setBusy(true);
    try { const r = await api<any>("POST", "/api/auth/send-otp", { body: { phoneNumber: normalizePhone(f.phoneNumber) } }); timer.start(r.data?.expiresInSeconds); showDevOtp(r.data?.otp); toast.success(r.message || "کد ارسال شد"); }
    catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  const submit = async () => {
    const errs: string[] = [];
    if (f.password.length < 6 || f.password.length > 30) errs.push("رمز عبور باید بین ۶ تا ۳۰ کاراکتر باشد.");
    if (f.firstName && (f.firstName.length < 2 || f.firstName.length > 50)) errs.push("نام باید بین ۲ تا ۵۰ کاراکتر باشد.");
    if (f.lastName && (f.lastName.length < 2 || f.lastName.length > 50)) errs.push("نام خانوادگی باید بین ۲ تا ۵۰ کاراکتر باشد.");
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) errs.push("فرمت ایمیل نامعتبر است.");
    if (errs.length) { errs.forEach((m) => toast.error(m)); return; }
    setBusy(true);
    try {
      const body: Record<string, string> = { phoneNumber: normalizePhone(f.phoneNumber), otp: f.otp, password: f.password };
      for (const k of ["firstName", "lastName", "email"] as const) if (f[k].trim()) body[k] = f[k].trim();
      const r = await api<{ token: string; user: User }>("POST", "/api/auth/register", { body });
      signIn(r.data!.token, r.data!.user); toast.success("ثبت‌نام با موفقیت انجام شد"); nav({ to: "/dashboard/profile" });
    } catch (e) { toastErr(e); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="ایجاد حساب کاربری">
      <div className="space-y-4">
        <div className="flex items-end gap-2">
          <div className="flex-1"><FieldLabel label="شماره موبایل *"><Input value={f.phoneNumber} onChange={set("phoneNumber")} dir="ltr" disabled={timer.sent} /></FieldLabel></div>
          <Button variant="outline" disabled={busy || !f.phoneNumber || timer.cooldown > 0} onClick={send}>{timer.sent ? (timer.cooldown ? mmss(timer.cooldown) : "ارسال مجدد") : "ارسال کد"}</Button>
        </div>
        {timer.sent && (
          <>
            <FieldLabel label="کد تایید *" hint={timer.remaining ? `اعتبار: ${mmss(timer.remaining)}` : "کد منقضی شد"}><Input value={f.otp} onChange={set("otp")} dir="ltr" className="text-center tracking-[0.5em]" /></FieldLabel>
            <FieldLabel label="رمز عبور * (۶ تا ۳۰ کاراکتر)"><Input type="password" value={f.password} onChange={set("password")} dir="ltr" /></FieldLabel>
            <div className="grid grid-cols-2 gap-3">
              <FieldLabel label="نام"><Input value={f.firstName} onChange={set("firstName")} /></FieldLabel>
              <FieldLabel label="نام خانوادگی"><Input value={f.lastName} onChange={set("lastName")} /></FieldLabel>
            </div>
            <FieldLabel label="ایمیل"><Input value={f.email} onChange={set("email")} dir="ltr" /></FieldLabel>
            <Button variant="gold" className="w-full" disabled={busy || f.otp.length !== 5} onClick={submit}>ثبت‌نام</Button>
          </>
        )}
        <p className="text-center text-sm">حساب دارید؟ <Link to="/login" className="font-bold text-gold">ورود</Link></p>
      </div>
    </AuthShell>
  );
}
