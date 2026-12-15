import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { seoHead, titles } from "@/lib/seo";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AuthShell, mmss, useOtpTimer } from "@/components/shop/AuthBits";
import { FieldLabel } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { normalizePhone, toEnDigits } from "@/lib/format";
import { showDevOtp, toastErr, useAuth, type User } from "@/lib/hooks";

export const Route = createFileRoute("/login")({
  head: () => seoHead({
    title: titles.page("ورود به حساب"),
    description: "ورود به حساب کاربری زرین‌شاپ.",
    path: "/login",
    noindex: true,
  }),
  // Only same-site paths are accepted, so the page cannot be used to bounce people to another site.
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  component: Login,
});

function Login() {
  const { signIn } = useAuth();
  const { redirect } = Route.useSearch();
  const nav = useNavigate();
  const timer = useOtpTimer();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [identifier, setId] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const done = (token: string, user: User, msg = "خوش آمدید") => { signIn(token, user); toast.success(msg); nav({ to: (redirect ?? "/") as "/" }); };

  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ expiresInSeconds: number; otp?: string }>("POST", "/api/auth/send-otp", { body: { phoneNumber: normalizePhone(phone) } });
      timer.start(r.data?.expiresInSeconds ?? 120); showDevOtp(r.data?.otp); toast.success(r.message || "کد ارسال شد");
    } catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  const verify = async () => {
    setBusy(true);
    try {
      const r = await api<{ token: string; user: User; isNewUser: boolean }>("POST", "/api/auth/verify-otp", { body: { phoneNumber: normalizePhone(phone), otp: toEnDigits(otp) } });
      done(r.data!.token, r.data!.user, r.data!.isNewUser ? "حساب کاربری شما ساخته شد 🎉" : "خوش آمدید");
    } catch (e: any) { toastErr(e); if (e?.status === 429) { timer.reset(); setOtp(""); } } finally { setBusy(false); }
  };
  const loginPw = async () => {
    setBusy(true);
    try {
      const id = identifier.includes("@") ? identifier.trim() : normalizePhone(identifier);
      const r = await api<{ token: string; user: User }>("POST", "/api/auth/login", { body: { identifier: id, password } });
      done(r.data!.token, r.data!.user);
    } catch (e) { toastErr(e); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="ورود | ثبت‌نام" sub="با شماره موبایل وارد شوید؛ اگر حساب ندارید خودکار ساخته می‌شود">
      <Tabs defaultValue="otp" dir="rtl">
        <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="otp">کد یکبار مصرف</TabsTrigger><TabsTrigger value="pw">رمز عبور</TabsTrigger></TabsList>
        <TabsContent value="otp" className="mt-5 space-y-4">
          <FieldLabel label="شماره موبایل"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="۰۹۱۲۳۴۵۶۷۸۹" dir="ltr" inputMode="tel" disabled={timer.sent} /></FieldLabel>
          {timer.sent ? (
            <>
              <FieldLabel label="کد تایید ۵ رقمی" hint={timer.remaining ? `اعتبار کد: ${mmss(timer.remaining)}` : "کد منقضی شد"}>
                <Input value={otp} onChange={(e) => setOtp(toEnDigits(e.target.value).replace(/\D/g, "").slice(0, 5))} dir="ltr" inputMode="numeric" className="text-center text-lg tracking-[0.5em]" autoFocus />
              </FieldLabel>
              <Button variant="gold" className="w-full" disabled={busy || otp.length !== 5} onClick={verify}>تایید و ورود</Button>
              <div className="flex justify-between text-xs">
                <button className="text-muted-foreground" onClick={timer.reset}>ویرایش شماره</button>
                <button className="text-gold disabled:text-muted-foreground" disabled={timer.cooldown > 0 || busy} onClick={send}>{timer.cooldown > 0 ? `ارسال مجدد تا ${mmss(timer.cooldown)}` : "ارسال مجدد کد"}</button>
              </div>
            </>
          ) : <Button variant="gold" className="w-full" disabled={busy || !phone} onClick={send}>دریافت کد تایید</Button>}
        </TabsContent>
        <TabsContent value="pw" className="mt-5 space-y-4">
          <FieldLabel label="شماره موبایل یا ایمیل"><Input value={identifier} onChange={(e) => setId(e.target.value)} dir="ltr" /></FieldLabel>
          <FieldLabel label="رمز عبور"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" /></FieldLabel>
          <Button variant="gold" className="w-full" disabled={busy || !identifier || !password} onClick={loginPw}>ورود</Button>
          <Link to="/forgot-password" className="block text-center text-xs text-gold">رمز عبور را فراموش کرده‌اید؟</Link>
        </TabsContent>
      </Tabs>
      <p className="mt-6 text-center text-sm">ثبت‌نام کامل با رمز عبور؟ <Link to="/register" className="font-bold text-gold">ایجاد حساب</Link></p>
    </AuthShell>
  );
}
