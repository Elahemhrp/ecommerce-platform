import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FieldLabel, selectCls } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { toastErr } from "@/lib/hooks";

const CATS = { payment: "پرداخت", order: "سفارش", product: "محصول", technical: "فنی", other: "سایر" };
const PRIO = { low: "کم", medium: "متوسط", high: "زیاد", critical: "بحرانی" };
const EMPTY = { subject: "", category: "other", priority: "medium", orderId: "", text: "" };

/** فرم ثبت تیکت؛ هم در صفحهٔ پشتیبانی حساب و هم با دکمهٔ گردِ پشتیبانی استفاده می‌شود. */
export function NewTicketDialog({ open, onOpenChange, showHistoryLink = false }: { open: boolean; onOpenChange: (o: boolean) => void; showHistoryLink?: boolean }) {
  const qc = useQueryClient();
  const orders = useQuery({ queryKey: ["orders-for-ticket"], enabled: open, queryFn: async () => (await api<any[]>("GET", "/api/orders/my-orders", { query: { limit: 50 } })).data ?? [] });
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const errs: string[] = [];
    if (f.subject.trim().length < 3 || f.subject.length > 200) errs.push("موضوع باید بین ۳ تا ۲۰۰ کاراکتر باشد.");
    if (f.text.trim().length < 5 || f.text.length > 5000) errs.push("متن پیام باید بین ۵ تا ۵۰۰۰ کاراکتر باشد.");
    if (errs.length) { errs.forEach((m) => toast.error(m)); return; }
    setBusy(true);
    try {
      await api("POST", "/api/support", { body: { subject: f.subject.trim(), category: f.category, priority: f.priority, text: f.text.trim(), ...(f.orderId ? { orderId: Number(f.orderId) } : {}) } });
      toast.success("تیکت ثبت شد"); onOpenChange(false); setF(EMPTY); qc.invalidateQueries({ queryKey: ["tickets"] });
    } catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle>ثبت تیکت جدید</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <FieldLabel label="موضوع *"><Input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} maxLength={200} /></FieldLabel>
          <div className="grid grid-cols-3 gap-2">
            <FieldLabel label="دسته"><select className={selectCls} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></FieldLabel>
            <FieldLabel label="اولویت"><select className={selectCls} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{Object.entries(PRIO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></FieldLabel>
            <FieldLabel label="سفارش"><select className={selectCls} value={f.orderId} onChange={(e) => setF({ ...f, orderId: e.target.value })}><option value="">—</option>{orders.data?.map((o) => <option key={o.id} value={o.id}>#{o.id}</option>)}</select></FieldLabel>
          </div>
          <FieldLabel label="متن پیام *"><Textarea rows={5} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} maxLength={5000} /></FieldLabel>
          <Button variant="gold" className="w-full" disabled={busy} onClick={submit}>ارسال تیکت</Button>
          {showHistoryLink && <Link to="/dashboard/support" onClick={() => onOpenChange(false)} className="block text-center text-sm text-gold">مشاهده تیکت‌های قبلی</Link>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
