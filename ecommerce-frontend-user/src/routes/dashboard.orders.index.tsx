import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Package } from "lucide-react";
import { useState } from "react";
import { OrderCard, PageTitle, SortSelect } from "@/components/shop/account";
import { Button } from "@/components/ui/button";
import { Empty, Pagination, Skel } from "@/components/shop/bits";
import { api } from "@/lib/api";

export const Route = createFileRoute("/dashboard/orders/")({ component: Orders });

function Orders() {
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["orders", { sort, page }],
    queryFn: () => api<any[]>("GET", "/api/orders/my-orders", { query: { sort, page, limit: 10 } }),
    placeholderData: (p) => p,
  });
  return (
    <div dir="rtl" className="text-right">
      <PageTitle title="سفارش‌های من" action={<SortSelect value={sort} onChange={(v) => { setSort(v); setPage(1); }} />} />
      {q.isLoading ? <Skel className="h-60" /> : !q.data?.data?.length ? (
        <Empty icon={<Package />} title="هنوز سفارشی ثبت نکرده‌اید">
          <Button asChild variant="gold" className="min-h-[44px] rounded-xl"><Link to="/products">شروع خرید</Link></Button>
        </Empty>
      ) : (
        <div className={q.isFetching ? "opacity-60 transition-opacity" : ""}>
          {q.data.data.map((o) => <OrderCard key={o.id} o={o} />)}
        </div>
      )}
      <Pagination pagination={q.data?.pagination} onPage={setPage} />
    </div>
  );
}
