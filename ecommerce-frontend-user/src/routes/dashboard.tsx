import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { seoHead, titles } from "@/lib/seo";
import { BadgeCheck, CreditCard, Heart, LifeBuoy, Lock, LogOut, MapPin, MessageSquare, Package, User } from "lucide-react";
import { Skel } from "@/components/shop/bits";
import { Button } from "@/components/ui/button";
import { fullName } from "@/lib/account";
import { faDigits } from "@/lib/format";
import { useAuth } from "@/lib/hooks";

export const Route = createFileRoute("/dashboard")({
  head: () => seoHead({
    title: titles.page("حساب کاربری من"),
    description: "مدیریت پروفایل، سفارش‌ها، آدرس‌ها، علاقه‌مندی‌ها و تیکت‌های پشتیبانی.",
    path: "/dashboard",
    noindex: true,
  }),
  component: DashboardLayout,
});

type NavItem = readonly [to: string, label: string, icon: typeof User];
/** Exactly the account sections, in the order users expect them. Overview lives behind the user card link. */
const NAV: NavItem[] = [
  ["/dashboard/profile", "پروفایل من", User],
  ["/dashboard/location", "آدرس و نقشه", MapPin],
  ["/dashboard/security", "امنیت و رمز عبور", Lock],
  ["/dashboard/orders", "سفارش‌های من", Package],
  ["/dashboard/payments", "تراکنش‌های مالی", CreditCard],
  ["/dashboard/reviews", "نظرات من", MessageSquare],
  ["/dashboard/activity", "بازدیدها و علاقه‌مندی‌ها", Heart],
  ["/dashboard/support", "تیکت‌های پشتیبانی", LifeBuoy],
];

/** Gold avatar icon. The User model stores no profile image, so it is always the icon. */
function Avatar() {
  return <span className="grid size-14 shrink-0 place-items-center rounded-full bg-gold text-gold-foreground shadow-gold ring-4 ring-gold/20"><User className="size-7" /></span>;
}

function DashboardLayout() {
  const { user, loading, logout } = useAuth();

  if (loading) return <div className="mx-auto w-full max-w-7xl px-4 py-8"><Skel className="h-96" /></div>;
  if (!user)
    return (
      <div className="mx-auto w-full max-w-md px-4 py-20 text-center" dir="rtl">
        <p className="mb-4">برای دسترسی به پنل کاربری وارد شوید.</p>
        <Button asChild variant="gold" className="min-h-[44px]"><Link to="/login">ورود به حساب</Link></Button>
      </div>
    );
  const signOut = logout; // logout() already redirects to the home page
  const pill = "flex min-h-[44px] w-full items-center justify-start gap-2 rounded-xl px-3 py-2.5 text-right text-xs font-medium text-navy-foreground/80 ring-1 ring-white/10 transition-all hover:bg-white/10 hover:text-navy-foreground sm:text-sm";
  const pillActive = "!bg-gold !text-gold-foreground font-bold !ring-gold-soft shadow-[0_0_22px_-4px] shadow-gold";

  return (
    <div dir="rtl" lang="fa" className="mx-auto w-full max-w-full overflow-x-clip px-4 pb-28 pt-4 text-right sm:px-6 lg:pane-shell lg:grid lg:max-w-7xl lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:gap-4 lg:overflow-hidden lg:px-8 lg:py-0">
      {/* Laptop and up: two independent scroll panes, each with its own scrollbar on its RIGHT edge.
          Navy sidebar = pane 1 (stays put); white content = pane 2 (the one that scrolls with the wheel). */}
      <aside className="mb-5 min-w-0 print:hidden lg:pane-scroll lg:pane-contain lg:col-span-3 lg:mb-0 lg:min-h-0">
        <div className="pane-body lg:px-2 lg:py-6">
        <div className="rounded-3xl bg-navy p-4 text-navy-foreground shadow-card ring-1 ring-white/5 sm:p-5">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" aria-label="پیشخوان حساب کاربری" className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-gold">
              <Avatar />
              <div className="min-w-0 text-right">
                <p className="truncate text-base font-black">{fullName(user) || "کاربر عزیز"}</p>
                <p className="mt-0.5 truncate text-sm text-navy-foreground/70" dir="ltr" style={{ textAlign: "right" }}>{faDigits(user.phoneNumber)}</p>
                {user.isActive && <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400"><BadgeCheck className="size-3.5" /> حساب تایید شده</span>}
              </div>
            </Link>
            <Button variant="ghost" size="icon" className="size-11 shrink-0 rounded-xl text-rose-300 hover:bg-white/10 hover:text-rose-200" aria-label="خروج از حساب کاربری" onClick={signOut}><LogOut /></Button>
          </div>
          <nav aria-label="منوی حساب کاربری" className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800 pt-3 sm:grid-cols-4 lg:grid-cols-1">
            {NAV.map(([to, label, I]) => (
              <Link key={to} to={to} className={pill} activeProps={{ className: pillActive }}>
                <I className="size-[18px] shrink-0" /> <span className="min-w-0 leading-5">{label}</span>
              </Link>
            ))}
          </nav>
        </div>
        </div>
      </aside>

      {/* The page-level <main> lives in __root.tsx, so this is a plain section. */}
      <section className="min-w-0 lg:pane-scroll lg:col-span-9 lg:min-h-0">
        <div className="pane-body lg:px-2 lg:py-6"><Outlet /></div>
      </section>
    </div>
  );
}
