import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft, Crown, Home, Info, MapPin, Package, Phone, ScrollText, Store, User } from "lucide-react";
import { useMemo, useState } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCategories } from "@/lib/hooks";
import { childrenOf, pathTo, type Cat } from "@/lib/category-tree";
import { setUI, useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";
import { CatThumb } from "./CatThumb";
import { SearchBar } from "./SearchBar";
import { TrustBox } from "./TrustSeals";

const MENU = [
  [Home, "خانه", "/"], [Store, "فروشگاه", "/products"], [User, "پروفایل کاربری من", "/dashboard/profile"],
  [Package, "سفارش‌های من", "/dashboard/orders"], [MapPin, "آدرس‌های من", "/dashboard/location"],
  [ScrollText, "قوانین و مقررات", "/terms"], [Info, "درباره ما", "/about"], [Phone, "تماس با ما", "/contact"],
] as const;

/** One sub-category row. Rows that have their own children get an expand button; the title itself always opens the category page. */
function Branch({ cat, cats, activeIds, activeId, close }: { cat: Cat; cats: Cat[]; activeIds: Set<string>; activeId: string | null; close: () => void }) {
  const kids = childrenOf(cats, cat._id);
  const [open, setOpen] = useState(activeIds.has(cat._id));
  const link = (
    <Link to="/category/$slug" params={{ slug: cat.slug }} onClick={close}
      className={cn("flex-1 py-2 text-sm hover:text-foreground", activeId === cat._id ? "font-bold text-gold" : "text-muted-foreground")}>{cat.title}</Link>
  );
  if (!kids.length) return <li className="flex items-center justify-between">{link}<ChevronLeft className="size-3.5 text-muted-foreground" /></li>;
  return (
    <li>
      <div className="flex items-center">
        {link}
        <button type="button" aria-expanded={open} aria-label={`زیردسته‌های ${cat.title}`} onClick={() => setOpen((o) => !o)} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted">
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {open && (
        <ul className="ms-1 space-y-0.5 border-s border-border ps-3">
          {kids.map((k) => <Branch key={k._id} cat={k} cats={cats} activeIds={activeIds} activeId={activeId} close={close} />)}
        </ul>
      )}
    </li>
  );
}

export function MenuDrawer() {
  const tab = useUI((s) => s.menu);
  const close = () => setUI({ menu: null });
  const { data: cats = [] } = useCategories();
  const roots = useMemo(() => cats.filter((c) => !c.parent).sort((a, b) => a.order - b.order), [cats]);
  // دسته‌ای که الان باز است (از روی آدرس صفحه) تا مسیرش در منو باز نمایش داده شود
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { activeId, activeIds } = useMemo(() => {
    const slug = /^\/category\/([^/]+)/.exec(pathname)?.[1];
    const cur = slug ? cats.find((c) => c.slug === decodeURIComponent(slug)) : undefined;
    const chain = pathTo(cats, cur);
    return { activeId: cur?._id ?? null, activeIds: new Set(chain.map((c) => c._id)) };
  }, [cats, pathname]);

  return (
    <Sheet open={tab !== null} onOpenChange={(o) => { if (!o) close(); }}>
      <SheetContent side="right" dir="rtl" className="flex w-[88vw] flex-col gap-0 p-0 sm:max-w-sm">
        <SheetHeader className="border-b px-4 py-3.5">
          <SheetTitle className="flex items-center gap-2 text-lg font-black">
            <span className="grid size-8 place-items-center rounded-lg bg-navy text-gold"><Crown className="size-4" /></span>
            <span>زرین<span className="text-gold">شاپ</span></span>
          </SheetTitle>
          <SheetDescription className="sr-only">منوی اصلی و دسته‌بندی محصولات</SheetDescription>
        </SheetHeader>
        <div className="px-4 pt-4"><SearchBar placeholder="جستجوی محصولات..." onDone={close} /></div>
        <Tabs dir="rtl" value={tab ?? "menu"} onValueChange={(v) => setUI({ menu: v as "menu" | "cats" })} className="flex min-h-0 flex-1 flex-col pt-3">
          <TabsList className="mx-4 grid h-11 grid-cols-2 rounded-xl">
            <TabsTrigger value="menu" className="h-full rounded-lg data-[state=active]:text-gold">منو</TabsTrigger>
            <TabsTrigger value="cats" className="h-full rounded-lg data-[state=active]:text-gold">دسته‌بندی‌ها</TabsTrigger>
          </TabsList>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <TabsContent value="menu" className="mt-1">
              <ul className="divide-y px-4">
                {MENU.map(([I, label, to]) => (
                  <li key={to}>
                    <Link to={to as any} onClick={close} className="flex items-center gap-3 py-3.5 text-sm font-medium hover:text-gold" activeProps={{ className: "text-gold" }} activeOptions={{ exact: true }}>
                      <I className="size-5 text-muted-foreground" />
                      <span className="flex-1">{label}</span>
                      <ChevronLeft className="size-4 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </TabsContent>
            <TabsContent value="cats" className="mt-1 px-4">
              <Accordion type="single" collapsible dir="rtl" defaultValue={roots.find((r) => activeIds.has(r._id))?._id ?? ""}>
                {roots.map((r) => {
                  const kids = childrenOf(cats, r._id);
                  return (
                    <AccordionItem key={r._id} value={r._id}>
                      <AccordionTrigger className="py-3 hover:no-underline">
                        <span className="flex items-center gap-3">
                          <CatThumb src={r.image} className="size-9" />
                          <span className="font-semibold">{r.title}</span>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent>
                        <ul className="space-y-0.5 border-s-2 border-gold/30 ps-3">
                          <li><Link to="/category/$slug" params={{ slug: r.slug }} onClick={close} className={cn("block py-2 text-sm font-medium text-gold", activeId === r._id && "font-bold underline underline-offset-4")}>همه کالاهای {r.title}</Link></li>
                          {kids.map((c) => <Branch key={c._id} cat={c} cats={cats} activeIds={activeIds} activeId={activeId} close={close} />)}
                        </ul>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </TabsContent>
            <div className="p-4"><TrustBox /></div>
          </div>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
