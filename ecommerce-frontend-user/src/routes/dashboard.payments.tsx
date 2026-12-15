import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import { useState } from "react";
import { PageTitle, SortSelect, TransactionCard } from "@/components/shop/account";
import { Empty, Pagination, Skel } from "@/components/shop/bits";
import { api } from "@/lib/api";

export const Route = createFileRoute("/dashboard/payments")({ component: Payments });

function Payments() {
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["payments", { sort, page }],
    queryFn: () => api<any[]>("GET", "/api/payment/my-payments", { query: { sort, page, limit: 10 } }),
    placeholderData: (p) => p,
  });
  return (
    <div dir="rtl" className="text-right">
      <PageTitle title="تاریخچه تراکنش‌های مالی" action={<SortSelect value={sort} onChange={(v) => { setSort(v); setPage(1); }} />} />
      {q.isLoading ? <Skel className="h-60" /> : !q.data?.data?.length ? <Empty icon={<CreditCard />} title="هنوز تراکنشی ثبت نشده است" /> : (
        <div className={q.isFetching ? "opacity-60 transition-opacity" : ""}>
          {q.data.data.map((p) => <TransactionCard key={p.id} p={p} />)}
        </div>
      )}
      <Pagination pagination={q.data?.pagination} onPage={setPage} />
    </div>
  );
}
