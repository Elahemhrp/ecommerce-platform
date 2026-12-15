import { QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { ApiError } from "./lib/api";
import { setServerDown } from "./lib/server-status";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // خطاهای ۴xx (مثل ۴۰۴) تکرار نمی‌شوند؛ قطع بودن سرور و خطای ۵xx فقط یک‌بار دوباره امتحان می‌شود
        // (قبلاً ۳ بار با تأخیر زیاد تکرار می‌شد و کاربر مدت طولانی فقط اسکلتِ در حال بارگذاری می‌دید).
        retry: (count, error) => {
          const status = error instanceof ApiError ? error.status : 0;
          if (status >= 400 && status < 500) return false;
          return count < 1;
        },
        retryDelay: 800,
      },
    },
    queryCache: new QueryCache({
      // اگر صفحه هنوز هیچ دیتایی نگرفته و سرور در دسترس نیست، به‌جای اسکلت/صفحهٔ خالی «سرور در دسترس نیست» نشان بده.
      // خطای رفرش پس‌زمینه (وقتی دیتا از قبل هست) صفحه را خراب نمی‌کند تا مثلاً فرم نیمه‌پرشدهٔ پرداخت از بین نرود.
      onError: (error, query) => {
        if (error instanceof ApiError && error.status === 0 && query.state.data === undefined) setServerDown(true);
      },
    }),
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
