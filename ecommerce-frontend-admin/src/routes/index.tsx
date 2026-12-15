import { createFileRoute, redirect } from "@tanstack/react-router";

// The app is the admin console; "/" forwards to the dashboard.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/admin" });
  },
  head: () => ({
    meta: [
      { title: "پنل مدیریت فروشگاه | داشبورد" },
      { name: "description", content: "ورود به داشبورد مدیریت فروشگاه آنلاین." },
      { property: "og:title", content: "پنل مدیریت فروشگاه | داشبورد" },
      { property: "og:description", content: "ورود به داشبورد مدیریت فروشگاه آنلاین." },
    ],
  }),
});
