import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { seoHead, titles } from "@/lib/seo";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthShell, mmss, useOtpTimer } from "@/components/shop/AuthBits";
import { FieldLabel } from "@/components/shop/bits";
import { api, setToken } from "@/lib/api";
import { normalizePhone, toEnDigits } from "@/lib/format";
import { showDevOtp, toastErr } from "@/lib/hooks";

export const Route = createFileRoute("/forgot-password")({
  head: () => seoHead({
    title: titles.page("بازیابی رمز عبور"),
    description: "بازیابی رمز عبور حساب کاربری.",
    path: "/forgot-password",
    noindex: true,
  }),
  component: Forgot,
});

function Forgot() {
  const nav = useNavigate();
  const timer = useOtpTimer();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    try { const r = await api<any>("POST", "/api/auth/forgot-password", { body: { phoneNumber: normalizePhone(phone) } }); timer.start(r.data?.expiresInSeconds); showDevOtp(r.data?.otp); toast.success(r.message || "کد ارسال شد"); }
    catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  const reset = async () => {
    if (pw.length < 6 || pw.length > 30) { toast.error("رمز عبور باید بین ۶ تا ۳۰ کاراکتر باشد."); return; }
    setBusy(true);
    try { const r = await api("POST", "/api/auth/reset-password", { body: { phoneNumber: normalizePhone(phone), otp, newPassword: pw } }); setToken(null); toast.success(r.message || "رمز عبور تغییر کرد"); nav({ to: "/login" }); }
    catch (e) { toastErr(e); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="بازیابی رمز عبور" sub="کد تایید به شماره موبایل شما ارسال می‌شود">
      <div className="space-y-4">
        <FieldLabel label="شماره موبایل"><Input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" disabled={timer.sent} /></FieldLabel>
        {!timer.sent ? <Button variant="gold" className="w-full" disabled={busy || !phone} onClick={send}>ارسال کد</Button> : (
          <>
            <FieldLabel label="کد تایید" hint={timer.remaining ? `اعتبار: ${mmss(timer.remaining)}` : "کد منقضی شد"}><Input value={otp} onChange={(e) => setOtp(toEnDigits(e.target.value).replace(/\D/g, "").slice(0, 5))} dir="ltr" className="text-center tracking-[0.5em]" /></FieldLabel>
            <FieldLabel label="رمز عبور جدید (۶ تا ۳۰ کاراکتر)"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} dir="ltr" /></FieldLabel>
            <Button variant="gold" className="w-full" disabled={busy || otp.length !== 5} onClick={reset}>تغییر رمز عبور</Button>
            <button className="w-full text-xs text-gold disabled:text-muted-foreground" disabled={timer.cooldown > 0} onClick={send}>{timer.cooldown ? `ارسال مجدد تا ${mmss(timer.cooldown)}` : "ارسال مجدد کد"}</button>
          </>
        )}
      </div>
    </AuthShell>
  );
}
