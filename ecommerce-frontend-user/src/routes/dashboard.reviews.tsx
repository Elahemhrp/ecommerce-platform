import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty, Pagination, Panel, Pill, Skel, Stars, StatusBadge, selectCls } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { jdate } from "@/lib/format";
import { toastErr } from "@/lib/hooks";

export const Route = createFileRoute("/dashboard/reviews")({ component: MyReviews });

const LBL: Record<string, string> = { pending: "در انتظار تایید", approved: "تایید شده", rejected: "رد شده" };

function MyReviews() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ["myreviews", status, page], queryFn: () => api<any[]>("GET", "/api/reviews/my-reviews", { query: { status, page, limit: 10 } }) });
  const del = async (id: string) => {
    try { await api("DELETE", `/api/reviews/${id}`); toast.success("نظر حذف شد"); qc.invalidateQueries({ queryKey: ["myreviews"] }); } catch (e) { toastErr(e); }
  };
  return (
    <div dir="rtl" className="text-right">
    <h1 className="sr-only">نظرات من</h1>
    <Panel title="نظرات من" action={<select className={selectCls} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">همه</option>{Object.entries(LBL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}>
      {q.isLoading ? <Skel className="h-60" /> : !q.data?.data?.length ? <Empty title="هنوز نظری ثبت نکرده‌اید" /> : (
        <ul className="space-y-3">
          {q.data.data.map((r) => (
            <li key={r._id} className="flex gap-4 rounded-xl border p-4">
              <img src={r.productId?.images?.[0]} alt={r.productId?.title ?? ""} loading="lazy" decoding="async" className="size-16 rounded-lg object-cover" />
              <div className="flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to="/product/$slug" params={{ slug: r.productId.slug }} className="font-bold hover:text-gold">{r.productId.title}</Link>
                  <Stars value={r.rating} size={12} /><StatusBadge s={r.status} label={LBL[r.status] ?? r.status} />
                  {r.isVerifiedPurchase && <Pill t="success"><BadgeCheck className="size-3" /> خریدار واقعی</Pill>}
                </div>
                <p className="text-sm">{r.comment}</p>
                <p className="text-xs text-muted-foreground">{jdate(r.createdAt)}</p>
              </div>
              <Button variant="ghost" size="icon" className="text-danger" aria-label="حذف" onClick={() => del(r._id)}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
      <Pagination pagination={q.data?.pagination} onPage={setPage} />
    </Panel>
    </div>
  );
}
