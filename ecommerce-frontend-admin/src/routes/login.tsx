import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Crown, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/admin/fields";
import { Spinner } from "@/components/admin/common";
import { ErrorBullets } from "@/components/admin/notify";
import { api, API_BASE, errorMessages, setToken } from "@/lib/admin/api";
import { toEnDigits } from "@/lib/admin/format";

export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "ورود مدیر | پنل مدیریت فروشگاه" },
      { name: "description", content: "ورود امن مدیران به پنل مدیریت فروشگاه آنلاین." },
      { property: "og:title", content: "ورود مدیر | پنل مدیریت فروشگاه" },
      { property: "og:description", content: "ورود امن مدیران به پنل مدیریت فروشگاه آنلاین." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]);
    setLoading(true);
    try {
      const id = toEnDigits(identifier.trim());
      // بک‌اند یک فیلد identifier (ایمیل یا موبایل) می‌پذیرد.
      const res = await api.post<{ token?: string; user?: { role: string } }>("/api/auth/login", { identifier: id, password });
      if (res.data?.token) setToken(res.data.token);
      await navigate({ to: "/admin" });
    } catch (err) {
      setErrors(errorMessages(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-gradient p-4">
      <div dir="rtl" className="w-full max-w-md animate-fade-up rounded-2xl text-right border border-sidebar-border bg-card p-6 shadow-elegant sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-gradient text-primary-foreground shadow-gold">
            <Crown className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold">ورود به پنل ادمین زرین‌شاپ</h1>
          <p className="mt-1 text-sm text-muted-foreground">فقط حساب‌های با نقش مدیر امکان ورود دارند.</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="ایمیل یا شماره موبایل" required>
            <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="۰۹۱۲۳۴۵۶۷۸۹" autoComplete="username" />
          </Field>
          <Field label="رمز عبور" required>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </Field>
          {errors.length > 0 && (
            <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger-strong">
              <ErrorBullets messages={errors} />
            </div>
          )}
          <Button type="submit" variant="gold" className="h-10 w-full" disabled={loading || !identifier || !password}>
            {loading ? <Spinner /> : <LogIn />}
            ورود
          </Button>
        </form>
        {import.meta.env.DEV && (
          <p className="mt-4 text-center text-[11px] text-muted-foreground">
            سرور: <span className="ltr-nums">{API_BASE}</span>
          </p>
        )}
      </div>
    </div>
  );
}
