import { QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { ApiError } from "./lib/admin/api";
import { setServerDown } from "./lib/admin/server-status";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      // اگر صفحه هنوز هیچ دیتایی نگرفته و سرور در دسترس نیست، به‌جای پیام خطای جدول «سرور در دسترس نیست» نشان بده.
      // خطای رفرش پس‌زمینه (وقتی دیتا از قبل هست) صفحه را خراب نمی‌کند تا فرم نیمه‌پرشده از بین نرود.
      onError: (error, query) => {
        if (error instanceof ApiError && error.status === 0 && query.state.data === undefined) setServerDown(true);
      },
    }),
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // The admin pages scroll inside #admin-scroll (not the window): reset it on every navigation too.
    scrollToTopSelectors: ["#admin-scroll"],
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
