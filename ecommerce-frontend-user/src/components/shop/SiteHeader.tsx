import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft, Crown, Heart, LayoutGrid, LogOut, Mail, MapPin, Menu, Moon, Phone, ShoppingCart, Sun, User } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { childrenOf } from "@/lib/category-tree";
import { faNum } from "@/lib/format";
import { useAuth, useCart, useCategories } from "@/lib/hooks";
import { setUI } from "@/lib/ui-store";
import { CartItems, CartSummary } from "./CartContents";
import { SearchBar } from "./SearchBar";
import { FooterSeals } from "./TrustSeals";

/** آدرس واقعی پنل مدیریت (پروژهٔ جدا). در توسعه پیش‌فرض لوکال است؛ در انتشار باید VITE_ADMIN_URL تنظیم شود. */
const ADMIN_URL: string = import.meta.env["VITE_ADMIN_URL"] || (import.meta.env.DEV ? "http://localhost:5173/admin" : "");

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { const d = localStorage.getItem("theme") === "dark"; setDark(d); document.documentElement.classList.toggle("dark", d); }, []);
  return (
    <Button variant="ghost" size="icon" aria-label="تغییر تم" onClick={() => { const d = !dark; setDark(d); localStorage.setItem("theme", d ? "dark" : "light"); document.documentElement.classList.toggle("dark", d); }}>
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

function MegaMenu() {
  const { data: cats = [] } = useCategories();
  const roots = useMemo(() => cats.filter((c) => !c.parent).sort((a, b) => a.order - b.order), [cats]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const curRoot = roots.find((r) => r._id === active) ?? roots[0];
  const children = childrenOf(cats, curRoot?._id);
  const close = () => setOpen(false);
  // Hover shows a quick preview; a click (or a tap on touch screens) opens the full category sidebar.
  const openSidebar = () => { close(); setUI({ menu: "cats" }); };
  return (
    <div className="relative" onMouseLeave={close}>
      <button onMouseEnter={() => setOpen(true)} onClick={openSidebar} aria-haspopup="dialog" className="flex items-center gap-1.5 py-3 text-sm font-medium hover:text-gold">
        <LayoutGrid className="size-4" /> دسته‌بندی کالاها <ChevronDown className="size-3.5" />
      </button>
      {open && roots.length > 0 && curRoot && (
        <div className="absolute start-0 top-full z-50 flex max-h-[min(70dvh,26rem)] w-[520px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border bg-popover shadow-card">
          {/* ستون دسته‌های اصلی: اسکرول مستقل، نوار اسکرول سمت راست */}
          <div className="pane-scroll pane-contain w-40 shrink-0 border-e bg-muted/40">
            <ul className="pane-body py-1.5">
              {roots.map((r) => (
                <li key={r._id} onMouseEnter={() => setActive(r._id)}>
                  <Link to="/category/$slug" params={{ slug: r.slug }} onClick={close} className={`block px-4 py-1.5 text-sm ${curRoot._id === r._id ? "bg-card font-bold text-gold" : "text-muted-foreground hover:text-foreground"}`}>{r.title}</Link>
                </li>
              ))}
            </ul>
          </div>
          {/* ستون زیردسته‌ها: فقط متن، بدون عکس */}
          <div className="pane-scroll pane-contain min-w-0 flex-1">
            <div className="pane-body p-4">
              <Link to="/category/$slug" params={{ slug: curRoot.slug }} onClick={close} className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-gold hover:underline">
                همه کالاهای {curRoot.title} <ChevronLeft className="size-3.5" />
              </Link>
              {children.length > 0 ? (
                <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                  {children.map((c) => {
                    const subs = childrenOf(cats, c._id);
                    return (
                      <div key={c._id}>
                        <Link to="/category/$slug" params={{ slug: c.slug }} onClick={close} className="block text-sm font-medium hover:text-gold">{c.title}</Link>
                        {subs.length > 0 && (
                          <ul className="mt-1 space-y-0.5">
                            {subs.map((sc) => <li key={sc._id}><Link to="/category/$slug" params={{ slug: sc.slug }} onClick={close} className="block text-xs text-muted-foreground hover:text-gold">{sc.title}</Link></li>)}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">این دسته زیرمجموعه‌ای ندارد.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SiteHeader() {
  const { user, loading: authLoading, logout } = useAuth();
  const { count } = useCart();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  // منوی کاربر با کلیک بیرون از آن یا زدن Esc بسته شود
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent | TouchEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("touchstart", onDown); document.removeEventListener("keydown", onKey); };
  }, [menu]);
  // Controlled so the cart drawer closes by itself when the user continues to checkout or opens a product.
  const [cartOpen, setCartOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => { setCartOpen(false); }, [path]);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const publish = () => document.documentElement.style.setProperty("--site-header-h", `${el.offsetHeight}px`);
    publish();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", publish);
      return () => window.removeEventListener("resize", publish);
    }
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <header ref={headerRef} className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="relative mx-auto flex max-w-7xl items-center gap-1 px-3 py-2 sm:px-4">
        <Button variant="ghost" size="icon" aria-label="منو" onClick={() => setUI({ menu: "menu" })}><Menu /></Button>
        <Link to="/" aria-label="زرین‌شاپ - صفحه اصلی" className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2 text-lg font-black sm:text-xl">
          <span className="grid size-9 place-items-center rounded-xl bg-navy text-gold"><Crown className="size-5" /></span>
          <span className="hidden min-[440px]:inline">زرین<span className="text-gold">شاپ</span></span>
        </Link>
        <div className="ms-auto flex items-center gap-0.5">
          <ThemeToggle />
          {user?.role === "admin" && ADMIN_URL && <Button asChild variant="gold" size="sm" className="hidden sm:inline-flex"><a href={ADMIN_URL}>پنل مدیریت</a></Button>}
          <Button asChild variant="ghost" size="icon" aria-label="علاقه‌مندی‌ها"><Link to="/dashboard/activity"><Heart /></Link></Button>
          <Sheet open={cartOpen} onOpenChange={setCartOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="relative" aria-label="سبد خرید">
                <ShoppingCart />
                {count > 0 && <span className="absolute -top-0.5 -end-0.5 grid size-5 place-items-center rounded-full bg-gold text-[10px] font-bold text-gold-foreground">{faNum(count)}</span>}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-full flex-col sm:max-w-md">
              <SheetHeader><SheetTitle>سبد خرید</SheetTitle></SheetHeader>
              <div className="flex-1 overflow-y-auto px-4"><CartItems compact /></div>
              {count > 0 && (
                <div className="space-y-3 border-t p-4">
                  <CartSummary />
                  <div className="grid grid-cols-2 gap-2">
                    <Button asChild variant="outline"><Link to="/cart" onClick={() => setCartOpen(false)}>مشاهده سبد</Link></Button>
                    {user
                      ? <Button asChild variant="gold"><Link to="/checkout" onClick={() => setCartOpen(false)}>ادامه خرید</Link></Button>
                      : <Button asChild variant="gold"><Link to="/login" search={{ redirect: "/checkout" }} onClick={() => setCartOpen(false)}>ورود و ادامه خرید</Link></Button>}
                  </div>
                </div>
              )}
            </SheetContent>
          </Sheet>
          {authLoading ? (
            <span aria-hidden className="inline-block h-9 w-9 animate-pulse rounded-full bg-muted sm:w-28" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <Button variant="ghost" size="sm" onClick={() => setMenu((m) => !m)} className="gap-2 px-2" aria-label="حساب کاربری">
                <User />
                <span className="hidden max-w-24 truncate md:inline">{user.firstName || "حساب من"}</span>
              </Button>
              {menu && (
                <div className="absolute end-0 top-full z-50 mt-2 w-48 rounded-xl border bg-popover p-1 shadow-card" onClick={() => setMenu(false)}>
                  {[["/dashboard/profile", "پروفایل من"], ["/dashboard/orders", "سفارش‌ها"], ["/dashboard/support", "پشتیبانی"]].map(([to, l]) => (
                    <Link key={to} to={to as any} className="block rounded-lg px-3 py-2 text-sm hover:bg-muted">{l}</Link>
                  ))}
                  <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-danger hover:bg-muted"><LogOut className="size-4" /> خروج</button>
                </div>
              )}
            </div>
          ) : (
            <><Button asChild variant="ghost" size="icon" className="sm:hidden" aria-label="ورود"><Link to="/login"><User /></Link></Button><Button asChild variant="default" size="sm" className="hidden sm:inline-flex"><Link to="/login">ورود | ثبت‌نام</Link></Button></>
          )}
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-3 pb-3 sm:px-4"><SearchBar /></div>
      <nav aria-label="دسته‌بندی و پیوندهای اصلی" className="mx-auto hidden max-w-7xl items-center gap-6 border-t px-4 lg:flex">
        <MegaMenu />
        <Link to="/products" className="text-sm hover:text-gold">همه محصولات</Link>
        <Link to="/products" search={{ sort: "bestselling" } as any} className="text-sm hover:text-gold">پرفروش‌ترین‌ها</Link>
        <Link to="/products" search={{ inStock: "true" } as any} className="text-sm hover:text-gold">کالاهای موجود</Link>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer dir="rtl" className="mt-16 w-full max-w-full overflow-x-hidden bg-navy text-right text-navy-foreground">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.2fr_0.8fr_1fr_1.4fr] [&>*]:min-w-0">
        <div>
          <p className="text-lg font-black">زرین<span className="text-gold">شاپ</span></p>
          <p className="mt-2 text-sm leading-7 opacity-70">فروشگاه آنلاین کالای دیجیتال با ضمانت اصالت و ارسال سریع به سراسر ایران.</p>
          <div className="mt-4 space-y-1.5 text-sm opacity-80">
            <p className="flex items-center gap-2"><Phone className="size-4 text-gold" /> <bdi dir="ltr">۰۲۱-۹۱۰۰۰۰۰۰</bdi></p>
            <p className="flex items-center gap-2"><Mail className="size-4 text-gold" /> support@zarinshop.ir</p>
            <p className="flex items-center gap-2"><MapPin className="size-4 text-gold" /> تهران، خیابان ولیعصر</p>
          </div>
        </div>
        <nav aria-label="دسترسی سریع" className="space-y-2 text-sm opacity-80">
          <p className="font-bold">دسترسی سریع</p>
          <Link to="/products" className="block">محصولات</Link>
          <Link to="/dashboard/orders" className="block">پیگیری سفارش</Link>
          <Link to="/dashboard/support" className="block">پشتیبانی</Link>
          <Link to="/faq" className="block">سوالات متداول</Link>
          <Link to="/terms" className="block">قوانین و مقررات</Link>
          <Link to="/about" className="block">درباره ما</Link>
          <Link to="/contact" className="block">تماس با ما</Link>
        </nav>
        <div className="text-sm opacity-80"><p className="font-bold">ارسال</p><p className="mt-2 leading-7">ارسال عادی: ۳ تا ۵ روز کاری (۳۵٬۰۰۰ تومان)<br />ارسال پیشتاز: ۱ تا ۲ روز کاری (۷۵٬۰۰۰ تومان)<br />۷ روز ضمانت بازگشت کالا</p></div>
        <FooterSeals />
      </div>
      <p className="border-t border-navy-foreground/10 py-4 text-center text-xs opacity-60">© تمامی حقوق برای زرین‌شاپ محفوظ است.</p>
    </footer>
  );
}
