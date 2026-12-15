import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCheck, Lock, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Empty, Panel, Skel, StatusBadge } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { jdate } from "@/lib/format";
import { toastErr } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/support/$id")({ component: Ticket });

// دکمهٔ بازگشت به لیست تیکت‌ها (پایین صفحهٔ چت)
function BackToTickets({ className }: { className?: string }) {
  return (
    <Button asChild variant="gold" className={cn("rounded-xl", className)}>
      <Link to="/dashboard/support">بازگشت به تیکت‌ها</Link>
    </Button>
  );
}

function Ticket() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["ticket", id], retry: false, refetchInterval: 5000, queryFn: async () => (await api<any>("GET", `/api/support/${id}`)).data });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const t = q.data;
  if (q.isLoading) return <Skel className="h-96" />;
  if (!t) return <div dir="rtl" className="text-right"><Empty title="تیکت یافت نشد" /><div className="mt-4 flex justify-end"><BackToTickets /></div></div>;
  const closed = t.status === "closed";
  const refresh = () => { qc.invalidateQueries({ queryKey: ["ticket", id] }); qc.invalidateQueries({ queryKey: ["tickets"] }); };
  const send = async () => {
    if (!text.trim() || text.length > 5000) { toast.error("متن پیام باید بین ۱ تا ۵۰۰۰ کاراکتر باشد."); return; }
    setBusy(true);
    try { await api("POST", `/api/support/${id}/messages`, { body: { text: text.trim() } }); setText(""); refresh(); } catch (e) { toastErr(e); } finally { setBusy(false); }
  };
  const close = async () => { try { await api("PATCH", `/api/support/${id}/close`); toast.success("تیکت بسته شد"); refresh(); } catch (e) { toastErr(e); } };

  return (
    <div dir="rtl" className="text-right">
    <Panel title={`#${t.id} — ${t.subject}`} action={!closed && <Button variant="outline" size="sm" onClick={close}><Lock /> بستن تیکت</Button>}>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <StatusBadge s={t.status} /><StatusBadge s={t.priority} /><StatusBadge s={t.category} />
        {t.orderId && <Link to="/dashboard/orders/$id" params={{ id: String(t.orderId) }} className="text-gold">سفارش #{t.orderId}</Link>}
        {t.closedAt && <span className="text-muted-foreground">بسته شده در {jdate(t.closedAt)}</span>}
      </div>
      <div className="space-y-3 rounded-2xl bg-muted/50 p-4">
        {t.messages.map((m: any) => {
          const mine = m.senderRole === "user";
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-start" : "justify-end")}>
              <div className={cn("max-w-[80%] rounded-2xl px-4 py-2.5 text-sm", mine ? "rounded-ss-sm bg-navy text-navy-foreground" : "rounded-se-sm bg-card border")}>
                {!mine && <p className="mb-1 text-xs font-bold text-gold">پشتیبانی</p>}
                <p className="whitespace-pre-wrap leading-7">{m.text}</p>
                <p className="mt-1 flex items-center gap-1 text-[10px] opacity-70">{jdate(m.createdAt)}{mine && (m.isRead ? <CheckCheck className="size-3.5 text-gold-soft" /> : <Check className="size-3.5" />)}</p>
              </div>
            </div>
          );
        })}
      </div>
      {closed ? <p className="mt-4 rounded-xl bg-muted p-3 text-center text-sm text-muted-foreground">این تیکت بسته شده است</p> : (
        <div className="mt-4 flex gap-2">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="پاسخ خود را بنویسید…" rows={2} maxLength={5000} />
          <Button variant="gold" className="h-auto" disabled={busy} onClick={send}><Send /></Button>
        </div>
      )}
      <div className="mt-4 flex justify-end">
        <BackToTickets />
      </div>
    </Panel>
    </div>
  );
}
