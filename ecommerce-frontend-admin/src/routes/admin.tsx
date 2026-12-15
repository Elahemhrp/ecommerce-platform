import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { Crown, ShieldX } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminContext, useAdminQuery } from "@/components/admin/hooks";
import { Spinner } from "@/components/admin/common";
import { ServerDown } from "@/components/admin/ServerDown";
import { Button } from "@/components/ui/button";
import { api, ApiError, FORBIDDEN_MESSAGE, setToken } from "@/lib/admin/api";
import { setServerDown, useServerDown } from "@/lib/admin/server-status";
import type { User } from "@/lib/admin/types";

// The admin console talks to an external REST API from the browser (bearer token), so it renders client-only.
export const Route = createFileRoute("/admin")({
  ssr: false,
  component: AdminLayout,
});

function AdminLayout() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const serverDown = useServerDown();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // با رفتن به صفحهٔ دیگر دوباره امتحان می‌شود؛ اگر سرور هنوز قطع باشد کوئری‌های صفحهٔ جدید دوباره کارت را نشان می‌دهند.
  useEffect(() => {
    setServerDown(false);
  }, [pathname]);

  useEffect(() => {
    const onUnauthorized = () => void navigate({ to: "/login" });
    window.addEventListener("admin:unauthorized", onUnauthorized);
    return () => window.removeEventListener("admin:unauthorized", onUnauthorized);
  }, [navigate]);

  const me = useAdminQuery<{ user?: User } | User>("/api/auth/me");
  const user = me.data?.data ? ((me.data.data as { user?: User }).user ?? (me.data.data as User)) : null;

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) void navigate({ to: "/login" });
  }, [me.error, navigate]);

  async function logout() {
    try {
      await api.post("/api/auth/logout");
    } catch {
      /* ignore */
    }
    setToken(null);
    void navigate({ to: "/login" });
  }

  // 401 = وارد نشده‌ای؛ تا لحظهٔ رفتن به صفحهٔ ورود، هیچ بخشی از پنل نشان داده نشود (جلوگیری از چشمک‌زدن داشبورد)
  const unauthenticated = me.error instanceof ApiError && me.error.status === 401;

  if (me.isPending || unauthenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-navy-gradient text-navy-foreground">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-gradient text-primary-foreground shadow-gold">
          <Crown className="h-7 w-7" />
        </div>
        <div className="flex items-center gap-2 text-sm text-navy-muted">
          <Spinner /> {unauthenticated ? "در حال انتقال به صفحهٔ ورود…" : "در حال احراز هویت مدیر…"}
        </div>
      </div>
    );
  }

  // سرور خاموش است: فقط کارت «سرور در دسترس نیست» با «تلاش مجدد» (ورود با حساب دیگر اینجا بی‌معنی است)
  if (me.error instanceof ApiError && me.error.status === 0) {
    return (
      <ServerDown
        fullScreen
        onRecover={() => {
          setServerDown(false);
          void me.refetch();
        }}
      />
    );
  }

  const forbidden = (me.error instanceof ApiError && me.error.status === 403) || (user && user.role !== "admin");
  if (forbidden || me.error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="max-w-md rounded-2xl border bg-card p-8 text-center shadow-elegant">
          <ShieldX className="mx-auto h-12 w-12 text-danger" />
          <h1 className="mt-3 text-lg font-bold">{forbidden ? "دسترسی غیرمجاز" : "خطا در احراز هویت"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{forbidden ? FORBIDDEN_MESSAGE : (me.error as Error)?.message}</p>
          <div className="mt-5 flex justify-center gap-2">
            {!forbidden && (
              <Button variant="gold" onClick={() => void me.refetch()}>
                تلاش مجدد
              </Button>
            )}
            <Button variant="outline" onClick={() => void logout()}>
              ورود با حساب دیگر
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AdminContext.Provider value={{ admin: user, logout }}>
      <AdminShell onLogout={logout}>
        {serverDown ? (
          <ServerDown
            onRecover={() => {
              setServerDown(false);
              void qc.invalidateQueries({ queryKey: ["admin"] });
            }}
          />
        ) : (
          <Outlet />
        )}
      </AdminShell>
    </AdminContext.Provider>
  );
}
