import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { SiteFooter, SiteHeader } from "@/components/shop/SiteHeader";
import { MenuDrawer } from "@/components/shop/MenuDrawer";
import { BottomNav, GlobalSupportFab, SupportDrawer, isProductPath, usePath } from "@/components/shop/MobileNav";
import { EnamadDialog } from "@/components/shop/TrustSeals";
import { ServerDown } from "@/components/shop/ServerDown";
import { pingServer, setServerDown, useServerDown } from "@/lib/server-status";
import { hydrateUI } from "@/lib/ui-store";
import { seoMeta, titles } from "@/lib/seo";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">صفحه پیدا نشد</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          صفحه‌ای که دنبال آن هستید وجود ندارد.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            بازگشت به خانه
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          خطا در بارگذاری صفحه
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          مشکلی پیش آمد. دوباره تلاش کنید.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            تلاش مجدد
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            بازگشت به خانه
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      // 100% scale on phones; viewport-fit=cover lets the fixed bottom bars use the safe-area insets.
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      // Defaults for every route; each route overrides them via seoHead() (child values win).
      { title: titles.home },
      // Regional hints for engines that read them (Bing). Google ignores geo.* tags; hreflang/lang and the JSON-LD address do the real work.
      { name: "geo.region", content: "IR" },
      { name: "geo.placename", content: "تهران" },
      { name: "content-language", content: "fa-IR" },
      ...seoMeta({ title: titles.home, description: "خرید آنلاین موبایل، لپ‌تاپ و لوازم دیجیتال با ضمانت اصالت", path: "/" }),
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "sitemap", type: "application/xml", href: "/sitemap.xml" },
    ],
  }),
  // قبل از رندر صفحه (روی سرور SSR) سلامت بک‌اند سنجیده می‌شود؛ اگر قطع باشد از همان اولین نمایش
  // مستقیم کارت «ارتباط با زرین‌شاپ برقرار نشد» می‌آید، نه اول صفحه و بعد کارت.
  // فقط یک‌بار برای هر بار باز شدن سایت اجرا می‌شود (نه در هر جابه‌جایی بین صفحه‌ها).
  loader: async () => ({ serverDown: !(await pingServer(2500)) }),
  shouldReload: false,
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className="w-full max-w-full overflow-x-clip">
      <head>
        <HeadContent />
      </head>
      <body className="w-full max-w-full overflow-x-clip text-right">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <Shell />
      <Toaster position="top-center" dir="rtl" />
    </QueryClientProvider>
  );
}

function Shell() {
  const path = usePath();
  const qc = useQueryClient();
  const runtimeDown = useServerDown();
  // وضعیت اولیه از loader می‌آید (روی سرور و هنگام hydrate یکسان است تا ناسازگاری رندر پیش نیاید).
  const { serverDown: downAtLoad } = Route.useLoaderData();
  const [bootDown, setBootDown] = useState(downAtLoad);
  const serverDown = bootDown || runtimeDown;
  useEffect(() => { hydrateUI(); }, []);
  // با رفتن به صفحهٔ دیگر دوباره امتحان می‌شود؛ اگر سرور هنوز قطع باشد کوئری‌های صفحهٔ جدید دوباره کارت را نشان می‌دهند.
  useEffect(() => { setServerDown(false); }, [path]);
  // سرور قطع است: کل صفحه فقط کارت خطا را نشان می‌دهد (بدون هدر، فوتر و ناوبری).
  if (serverDown) {
    return <ServerDown onRecover={() => { setBootDown(false); setServerDown(false); void qc.invalidateQueries(); }} />;
  }
  return (
    <>
      {/* Bottom padding keeps content clear of the mobile tab bar / product buy dock. */}
      <div className={cn("flex min-h-screen w-full max-w-full flex-col overflow-x-clip", isProductPath(path) ? "pb-52 md:pb-0" : "pb-16 md:pb-0")}>
        <SiteHeader />
        <main className="flex-1">
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
        </main>
        <SiteFooter />
      </div>
      <BottomNav />
      <GlobalSupportFab />
      <MenuDrawer />
      <SupportDrawer />
      <EnamadDialog />
    </>
  );
}
