import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Home, LayoutGrid, LifeBuoy, MessageCircleMore, Plus, ShoppingCart, User } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/lib/api";
import { faNum, jdate } from "@/lib/format";
import { useAuth, useCart } from "@/lib/hooks";
import { setUI, useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";
import { Skel, StatusBadge } from "./bits";
import { NewTicketDialog } from "./NewTicketDialog";

export const usePath = () => useRouterState({ select: (s) => s.location.pathname });
export const isProductPath = (p: string) => p.startsWith("/product/");

/** Fixed mobile tab bar; hidden on product pages where the buy dock takes its place. */
export function BottomNav() {
  const path = usePath();
  const { user, loading: authLoading } = useAuth();
  const { count } = useCart();
  const menu = useUI((s) => s.menu);
  if (isProductPath(path)) return null;
  const item = "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition";
  const on = "text-gold";
  const off = "text-muted-foreground";
  return (
    <nav aria-label="ناوبری پایین" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-dock backdrop-blur md:hidden">
      <div className="flex">
        <Link to="/" className={cn(item, path === "/" && !menu ? on : off)}><Home className="size-5" />خانه</Link>
        <button onClick={() => setUI({ menu: "cats" })} className={cn(item, menu === "cats" ? on : off)}><LayoutGrid className="size-5" />دسته‌بندی</button>
        <Link to="/cart" className={cn(item, path === "/cart" ? on : off)}>
          <span className="relative">
            <ShoppingCart className="size-5" />
            {count > 0 && <span className="absolute -top-2 -end-2.5 grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold leading-4 text-gold-foreground">{faNum(count)}</span>}
          </span>
          سبد خرید
        </Link>
        <Link to={user || authLoading ? "/dashboard" : "/login"} className={cn(item, path.startsWith("/dashboard") || path === "/login" ? on : off)}><User className="size-5" />حساب کاربری</Link>
      </div>
    </nav>
  );
}

/** Round support button. Positioned by the caller (above the tab bar, or on the product buy dock). */
export function SupportFab({ className }: { className?: string }) {
  return (
    <button onClick={() => setUI({ support: true })} aria-label="گفتگو با پشتیبانی"
      className={cn("z-40 grid size-12 place-items-center rounded-full border-2 border-background bg-navy text-navy-foreground shadow-xl transition hover:scale-105 dark:bg-gold dark:text-gold-foreground", className)}>
      <MessageCircleMore className="size-6" />
    </button>
  );
}

/** Global placement used on every page except product pages on mobile. */
export function GlobalSupportFab() {
  const path = usePath();
  return <SupportFab className={cn("fixed left-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 md:left-6", isProductPath(path) && "hidden md:grid")} />;
}

/**
 * دکمهٔ گردِ پشتیبانی: کاربر واردشده تیکت‌های باز خودش را می‌بیند و با «تیکت جدید» به فرم کامل ثبت تیکت می‌رود.
 * مهمان باید اول وارد شود.
 */
export function SupportDrawer() {
  const open = useUI((s) => s.support);
  const { user, loading: authLoading } = useAuth();
  const [newOpen, setNewOpen] = useState(false);
  const close = () => setUI({ support: false });

  // «باز» یعنی بسته نشده (open / pending / answered). وضعیت در بک‌اند فقط تک‌مقداره فیلتر می‌شود، پس آخرین تیکت‌ها را می‌گیریم و اینجا جدا می‌کنیم.
  const list = useQuery({
    queryKey: ["tickets", "open-quick"],
    enabled: open && !!user,
    queryFn: async () => ((await api<any[]>("GET", "/api/support", { query: { limit: 50, sort: "updated" } })).data ?? []).filter((t) => t.status !== "closed"),
  });

  return (
    <>
      {user && <NewTicketDialog open={newOpen} onOpenChange={setNewOpen} />}
      <Sheet open={open && !authLoading} onOpenChange={(o) => setUI({ support: o })}>
        <SheetContent side="bottom" dir="rtl" className="mx-auto max-h-[88vh] gap-0 overflow-y-auto rounded-t-3xl p-0 sm:max-w-lg">
          <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-border" />
          <SheetHeader className="px-5 pb-3 pt-3">
            <SheetTitle className="flex items-center gap-2"><MessageCircleMore className="size-5 text-gold" /> پشتیبانی زرین‌شاپ</SheetTitle>
            <SheetDescription>سوالی دارید؟ تیکت ثبت کنید، کارشناسان ما پاسخ می‌دهند.</SheetDescription>
          </SheetHeader>
          <div className="px-5 pb-6">
            {!user ? (
              <div className="rounded-2xl bg-muted p-6 text-center">
                <LifeBuoy className="mx-auto size-10 text-gold" />
                <p className="mt-3 text-sm">برای گفتگو با پشتیبانی ابتدا وارد حساب کاربری شوید.</p>
                <Button asChild variant="gold" className="mt-4" onClick={close}><Link to="/login">ورود | ثبت‌نام</Link></Button>
              </div>
            ) : (
              <div className="space-y-3">
                <Button variant="gold" className="w-full" onClick={() => { close(); setNewOpen(true); }}><Plus /> تیکت جدید</Button>
                <p className="pt-1 text-xs font-bold text-muted-foreground">تیکت‌های باز شما</p>
                {list.isLoading ? <Skel className="h-32" /> : list.data?.length ? (
                  <ul className="divide-y rounded-2xl border">
                    {list.data.map((t) => (
                      <li key={t.id}>
                        <Link to="/dashboard/support/$id" params={{ id: String(t.id) }} onClick={close} className="flex items-center gap-2 px-3 py-3 hover:bg-muted/60">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{t.subject}</p>
                            <p className="text-[11px] text-muted-foreground">#{faNum(t.id)} · {jdate(t.updatedAt)}</p>
                          </div>
                          <StatusBadge s={t.status} />
                          <ChevronLeft className="size-4 text-muted-foreground" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : <p className="rounded-2xl bg-muted p-5 text-center text-sm text-muted-foreground">تیکت بازی ندارید.</p>}
                <Link to="/dashboard/support" onClick={close} className="block text-center text-sm text-gold">مشاهده همه تیکت‌ها</Link>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
