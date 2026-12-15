import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  BadgePercent,
  CreditCard,
  FolderTree,
  Headset,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  ShoppingBag,
  Users,
  Crown,
  UserCog,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { fullName } from "@/lib/admin/format";
import { Pill } from "./DataTable";
import { Avatar } from "./common";
import { useCurrentAdmin } from "./hooks";

export const NAV = [
  { to: "/admin", label: "داشبورد", icon: LayoutDashboard, exact: true },
  { to: "/admin/users", label: "کاربران", icon: Users },
  { to: "/admin/categories", label: "دسته‌بندی‌ها", icon: FolderTree },
  { to: "/admin/options", label: "ویژگی‌های دسته", icon: ListChecks },
  { to: "/admin/products", label: "محصولات", icon: Package },
  { to: "/admin/orders", label: "سفارش‌ها", icon: ShoppingBag },
  { to: "/admin/payments", label: "تراکنش‌های مالی", icon: CreditCard },
  { to: "/admin/discounts", label: "کدهای تخفیف", icon: BadgePercent },
  { to: "/admin/reviews", label: "نظرات کاربران", icon: MessageSquareText },
  { to: "/admin/support", label: "پشتیبانی", icon: Headset },
] as const;

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV.map((item) => {
        const active = "exact" in item && item.exact ? pathname === item.to || pathname === `${item.to}/` : pathname.startsWith(item.to);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-md transition-colors",
                active ? "bg-gold-gradient text-primary-foreground shadow-gold" : "bg-sidebar-accent/50 text-sidebar-primary",
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-gradient text-primary-foreground shadow-gold">
        <Crown className="h-5 w-5" />
      </div>
      <div>
        <div className="text-base font-extrabold text-sidebar-accent-foreground">زرین‌شاپ</div>
        <div className="text-[11px] text-sidebar-foreground/60">پنل مدیریت فروشگاه آنلاین</div>
      </div>
    </div>
  );
}

export function AdminShell({ children, onLogout }: { children: ReactNode; onLogout: () => void }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const admin = useCurrentAdmin();
  return (
    // Fixed-height app frame: the page itself never scrolls. The navy sidebar and the white content area are two
    // separate scroll containers, each with its own scrollbar on its right edge; the mouse wheel moves whichever
    // one the pointer is over (the white content area in practice).
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      {/* Desktop sidebar (right side in RTL) */}
      <aside className="scrollbar-right hidden h-full w-64 shrink-0 overflow-y-auto overscroll-contain border-l border-sidebar-border bg-sidebar [color-scheme:dark] lg:block">
        <div className="flex min-h-full flex-col">
          <Brand />
          <div className="flex-1 pb-6">
            <NavList />
          </div>
          <div className="border-t border-sidebar-border p-4 text-[11px] leading-5 text-sidebar-foreground/50">
            پنل مدیریت زرین‌شاپ — نسخه سازمانی
          </div>
        </div>
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="right" className="w-72 overflow-y-auto border-sidebar-border bg-sidebar p-0 text-sidebar-foreground [color-scheme:dark] [&>button]:text-sidebar-foreground">
          <SheetHeader className="sr-only">
            <SheetTitle>منوی مدیریت</SheetTitle>
            <SheetDescription>پیمایش بخش‌های پنل</SheetDescription>
          </SheetHeader>
          <Brand />
          <div className="pb-6">
            <NavList onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-20 grid h-16 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-sidebar-border bg-navy-gradient px-3 text-navy-foreground shadow-elegant sm:px-6">
          {/* Right: navigation menu button (mobile) + greeting (wide screens) */}
          <div className="flex items-center gap-3 justify-self-start">
            <Button variant="navy-ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="باز کردن منو">
              <Menu className="h-5 w-5" />
            </Button>
            <div className="hidden truncate text-sm text-navy-muted xl:block">به پنل مدیریت خوش آمدید{admin ? `، ${admin.firstName}` : ""}</div>
          </div>

          {/* Center: panel title */}
          <div className="flex items-center justify-center gap-2 text-center">
            <Crown className="hidden h-5 w-5 text-gold sm:block" aria-hidden />
            <span className="whitespace-nowrap text-sm font-extrabold tracking-tight sm:text-lg">پنل ادمین زرین‌شاپ</span>
          </div>

          {/* Left: avatar menu */}
          <div className="flex items-center gap-2 justify-self-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-full p-0.5 ring-1 ring-gold/40 transition hover:ring-gold" aria-label="حساب مدیر">
                  <Avatar user={admin} size="sm" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72 p-2">
                <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-3 text-right">
                  <Avatar user={admin} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold">{fullName(admin)}</div>
                    <Pill tone="gold" className="mt-1 px-2.5 py-0.5 text-[11px]">
                      <Crown className="h-3 w-3" /> مدیر ارشد فروشگاه
                    </Pill>
                    <div dir="ltr" className="mt-1 truncate text-right text-xs text-muted-foreground">
                      {admin?.email ?? "—"}
                    </div>
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="cursor-pointer gap-2 rounded-lg py-2.5 text-sm font-medium">
                  <Link to="/admin/profile">
                    <UserCog className="h-4 w-4 text-primary" /> حساب کاربری و تنظیمات مدیریت
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onLogout} className="cursor-pointer gap-2 rounded-lg py-2.5 text-sm font-medium text-danger focus:bg-danger-soft focus:text-danger-strong">
                  <LogOut className="h-4 w-4" /> خروج از حساب
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        {/* The white content area: its own scroll container, scrollbar on the right edge. */}
        <div id="admin-scroll" className="scrollbar-right min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <main className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
