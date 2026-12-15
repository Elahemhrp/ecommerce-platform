import { createFileRoute, Link } from "@tanstack/react-router";
import { seoHead, titles } from "@/lib/seo";
import { Award, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shop/bits";
import { InfoPage } from "@/components/shop/InfoPage";

export const Route = createFileRoute("/about")({
  head: () => seoHead({
    title: titles.page("درباره ما"),
    description: "آشنایی با زرین‌شاپ، فروشگاه آنلاین کالای دیجیتال اصل با ارسال سریع و پشتیبانی.",
    path: "/about",
  }),
  component: About,
});

function About() {
  const items = [
    [ShieldCheck, "تضمین اصالت", "همه کالاها اصل و دارای گارانتی معتبر هستند."],
    [Truck, "ارسال سریع", "ارسال عادی و پیشتاز به سراسر ایران."],
    [Sparkles, "پیشنهاد هوشمند", "پیشنهاد محصول متناسب با سلیقه هر کاربر."],
    [Award, "پشتیبانی", "پاسخگویی کارشناسان از طریق تیکت پشتیبانی."],
  ] as const;
  return (
    <InfoPage title="درباره زرین‌شاپ" sub="تجربه‌ای طلایی از خرید کالای دیجیتال">
      <Panel>
        <p className="text-sm leading-8 text-muted-foreground">زرین‌شاپ فروشگاه آنلاین موبایل، لپ‌تاپ، لوازم صوتی و ساعت هوشمند است. هدف ما ساده است: کالای اصل، قیمت شفاف و ارسال سریع، همراه با پشتیبانی که واقعا پاسخ می‌دهد.</p>
      </Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map(([I, t, d]) => (
          <div key={t} className="flex gap-3 rounded-2xl border bg-card p-4"><I className="size-6 shrink-0 text-gold" /><div><p className="font-bold">{t}</p><p className="mt-1 text-sm text-muted-foreground">{d}</p></div></div>
        ))}
      </div>
      <Button asChild variant="gold"><Link to="/products">مشاهده محصولات</Link></Button>
    </InfoPage>
  );
}
