import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ChevronLeft, Heart, LifeBuoy, MapPin, Package, Truck } from "lucide-react";
import { AddressCard, OrderCard, PageTitle, StatCard } from "@/components/shop/account";
import { Empty, Skel } from "@/components/shop/bits";
import { Button } from "@/components/ui/button";
import { fullName, useAddressBook, useOrderCounts, useTicketCount, useWishlist } from "@/lib/account";
import { defaultAddress } from "@/lib/address-book";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/hooks";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({ meta: [{ title: "پیشخوان حساب کاربری | زرین‌شاپ" }] }),
  component: Overview,
});

function Overview() {
  const { user } = useAuth();
  const orders = useOrderCounts(!!user);
  const tickets = useTicketCount(!!user);
  const wish = useWishlist(user);
  const book = useAddressBook(user);
  const recent = useQuery({ queryKey: ["orders", "recent"], enabled: !!user, queryFn: async () => (await api<any[]>("GET", "/api/orders/my-orders", { query: { sort: "newest", limit: 3 } })).data ?? [] });
  const addr = defaultAddress(book.list);

  return (
    <div dir="rtl" className="text-right">
      <PageTitle title={`سلام${fullName(user) ? "، " + fullName(user) : ""} 👋`} desc="خلاصه‌ای از وضعیت سفارش‌ها و فعالیت‌های شما" />
      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4 sm:gap-4">
        <StatCard to="/dashboard/orders" label="سفارش‌های جاری" value={orders.loading ? undefined : orders.active} icon={<Truck className="size-5" />} tone="bg-info/15 text-info" />
        <StatCard to="/dashboard/orders" label="تحویل شده" value={orders.loading ? undefined : orders.counts["delivered"]} icon={<CheckCircle2 className="size-5" />} tone="bg-success/15 text-success" />
        <StatCard to="/dashboard/activity" label="علاقه‌مندی‌ها" value={wish.loading ? undefined : wish.items.length} icon={<Heart className="size-5" />} tone="bg-danger/15 text-danger" />
        <StatCard to="/dashboard/support" label="تیکت‌های پشتیبانی" value={tickets.data} icon={<LifeBuoy className="size-5" />} tone="bg-gold/15 text-gold" />
      </div>
      <div className="grid gap-6 xl:grid-cols-5">
        <section className="min-w-0 xl:col-span-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">سفارش‌های اخیر</h2>
            <Link to="/dashboard/orders" className="flex min-h-[44px] items-center gap-1 text-sm text-gold">همه سفارش‌ها <ChevronLeft className="size-4" /></Link>
          </div>
          {recent.isLoading ? <Skel className="h-64" /> : !recent.data?.length ? (
            <Empty icon={<Package />} title="هنوز سفارشی ثبت نکرده‌اید"><Button asChild variant="gold" className="min-h-[44px] rounded-xl"><Link to="/products">شروع خرید</Link></Button></Empty>
          ) : <div>{recent.data.map((o) => <OrderCard key={o.id} o={o} compact />)}</div>}
        </section>
        <section className="min-w-0 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">آدرس پیش‌فرض ارسال</h2>
            <Link to="/dashboard/location" className="flex min-h-[44px] items-center gap-1 text-sm text-gold">مدیریت آدرس‌ها <ChevronLeft className="size-4" /></Link>
          </div>
          {addr ? <AddressCard a={addr} /> : (
            <Empty icon={<MapPin />} title="هنوز آدرسی ثبت نشده است"><Button asChild variant="outline" className="min-h-[44px] rounded-xl"><Link to="/dashboard/location">افزودن آدرس</Link></Button></Empty>
          )}
        </section>
      </div>
    </div>
  );
}
