import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LifeBuoy, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Empty, FieldLabel, Pagination, Panel, Skel, StatusBadge, selectCls } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { faDigits, jdate, toEnDigits } from "@/lib/format";
import { toastErr } from "@/lib/hooks";
import { NewTicketDialog } from "@/components/shop/NewTicketDialog";

export const Route = createFileRoute("/dashboard/support/")({ component: Support });

const CATS = { payment: "پرداخت", order: "سفارش", product: "محصول", technical: "فنی", other: "سایر" };
const PRIO = { low: "کم", medium: "متوسط", high: "زیاد", critical: "بحرانی" };
const STAT = { open: "باز", pending: "در انتظار", answered: "پاسخ داده شده", closed: "بسته" };

function Support() {
  const [f, setF] = useState({ status: "", category: "", orderId: "", search: "", page: 1 });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: toEnDigits(e.target.value), page: 1 });
  const q = useQuery({ queryKey: ["tickets", f], queryFn: () => api<any[]>("GET", "/api/support", { query: { ...f, sort: "updated", limit: 10 } }), placeholderData: (p) => p });
  const [open, setOpen] = useState(false);
  return (
    <div dir="rtl" className="text-right">
    <h1 className="sr-only">تیکت‌های پشتیبانی</h1>
    <Panel title="تیکت‌های پشتیبانی" action={<Button variant="gold" size="sm" onClick={() => setOpen(true)}><Plus /> تیکت جدید</Button>}>
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Input placeholder="جستجو در موضوع" value={f.search} onChange={set("search")} />
        <Input placeholder="شماره سفارش" value={f.orderId} onChange={set("orderId")} />
        <select className={selectCls} value={f.status} onChange={set("status")}><option value="">همه وضعیت‌ها</option>{Object.entries(STAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select className={selectCls} value={f.category} onChange={set("category")}><option value="">همه دسته‌ها</option>{Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      {q.isLoading ? <Skel className="h-60" /> : !q.data?.data?.length ? <Empty icon={<LifeBuoy />} title="تیکتی یافت نشد" /> : (
        <div className="space-y-2">
          {q.data.data.map((t) => (
            <Link key={t.id} to="/dashboard/support/$id" params={{ id: String(t.id) }} className="flex flex-wrap items-center gap-2 rounded-xl border p-4 hover:border-gold">
              <b>#{faDigits(t.id)}</b><span className="font-medium">{t.subject}</span>
              <StatusBadge s={t.status} /><StatusBadge s={t.priority} label={(PRIO as any)[t.priority]} /><StatusBadge s={t.category} />
              {t.orderId && <span className="text-xs">سفارش #{faDigits(t.orderId)}</span>}
              <span className="ms-auto text-xs text-muted-foreground">{jdate(t.updatedAt)}</span>
            </Link>
          ))}
        </div>
      )}
      <Pagination pagination={q.data?.pagination} onPage={(page) => setF({ ...f, page })} />
      <NewTicketDialog open={open} onOpenChange={setOpen} />
    </Panel>
    </div>
  );
}
