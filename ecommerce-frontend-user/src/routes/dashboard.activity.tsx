import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { HeartOff, Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty, Panel, Skel, StatusBadge, statusLabel } from "@/components/shop/bits";
import { interactionsQuery, useWishlist } from "@/lib/account";
import { faNum, jdate, price } from "@/lib/format";
import { toastErr, useAuth } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/activity")({ component: ActivityPage });

function ActivityPage() {
  const { user } = useAuth();
  const [action, setAction] = useState("");
  const q = useQuery({ ...interactionsQuery, enabled: !!user });
  const wish = useWishlist(user);

  const removeFromWishlist = async (productId: string) => {
    try {
      await wish.remove.mutateAsync(productId);
      toast.success("از علاقه‌مندی‌ها حذف شد");
    } catch (e) { toastErr(e); }
  };

  // The "علاقه‌مندی" tab shows the current wishlist (each product once); the other tabs show the activity log.
  const onWishTab = action === "wishlist";
  const list = onWishTab ? wish.items : (q.data ?? []).filter((i) => i.productId && (!action || i.action === action));
  const loading = onWishTab ? wish.loading : q.isLoading;

  return (
    <div dir="rtl" className="text-right">
    <h1 className="sr-only">بازدیدها و علاقه‌مندی‌ها</h1>
    <Panel title="بازدیدها و علاقه‌مندی‌های اخیر">
      <div className="mb-4 flex flex-wrap gap-1">
        {["", "view", "click", "add_to_cart", "wishlist", "purchase"].map((a) => (
          <button key={a} onClick={() => setAction(a)} className={cn("rounded-full px-3 py-1 text-sm", action === a ? "bg-navy text-navy-foreground" : "hover:bg-muted")}>{a ? statusLabel(a) : "همه"}</button>
        ))}
      </div>
      {loading ? <Skel className="h-60" /> : !list.length ? <Empty title={onWishTab ? "هنوز محصولی به علاقه‌مندی‌ها اضافه نکرده‌اید" : "فعالیتی ثبت نشده است"} /> : (
        <ul className="divide-y">
          {list.map((i) => {
            const pid = i.productId._id;
            const canRemove = i.action === "wishlist" && wish.has(pid);
            return (
              <li key={i._id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                {i.productId.images?.[0] && <img src={i.productId.images[0]} alt={i.productId.title} loading="lazy" decoding="async" className="size-12 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <Link to="/product/$slug" params={{ slug: i.productId.slug }} className="font-medium hover:text-gold">{i.productId.title}</Link>
                  <p className="text-xs text-muted-foreground">{price(i.productId.price)}</p>
                </div>
                <StatusBadge s={i.action} />
                {!onWishTab && <span className="flex items-center gap-1 text-xs text-muted-foreground">{i.metadata?.deviceType === "mobile" ? <Smartphone className="size-3.5" /> : <Monitor className="size-3.5" />}{i.metadata?.deviceType || "—"}</span>}
                {!onWishTab && (i.timeSpent ?? i.metadata?.timeSpent ?? 0) > 0 && <span className="text-xs">{faNum((i.timeSpent ?? i.metadata?.timeSpent)!)} ثانیه</span>}
                <span className="text-xs text-muted-foreground">{jdate(i.createdAt)}</span>
                {canRemove && (
                  <Button type="button" variant="ghost" size="sm" disabled={wish.remove.isPending} onClick={() => removeFromWishlist(pid)} aria-label={`حذف ${i.productId.title} از علاقه‌مندی‌ها`} className="h-8 gap-1.5 rounded-lg px-2.5 text-xs text-danger hover:bg-danger/10 hover:text-danger">
                    <HeartOff className="size-4" /> <span className="hidden sm:inline">حذف از علاقه‌مندی‌ها</span>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
    </div>
  );
}
