import { createFileRoute } from "@tanstack/react-router";
import { seoHead, titles } from "@/lib/seo";
import { Clock, Mail, MapPin, MessageCircleMore, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shop/bits";
import { InfoPage } from "@/components/shop/InfoPage";
import { setUI } from "@/lib/ui-store";

export const Route = createFileRoute("/contact")({
  head: () => seoHead({
    title: titles.page("تماس با ما"),
    description: "راه‌های ارتباط با زرین‌شاپ: تلفن، ایمیل، آدرس فروشگاه و تیکت پشتیبانی.",
    path: "/contact",
  }),
  component: Contact,
});

function Contact() {
  const rows = [
    [Phone, "تلفن پشتیبانی", "۰۲۱-۹۱۰۰۰۰۰۰"],
    [Mail, "ایمیل", "support@zarinshop.ir"],
    [MapPin, "آدرس", "تهران، خیابان ولیعصر"],
    [Clock, "ساعات پاسخگویی", "شنبه تا پنجشنبه، ۹ تا ۱۸"],
  ] as const;
  return (
    <InfoPage title="تماس با ما" sub="سریع‌ترین راه، ثبت تیکت پشتیبانی است.">
      <Panel>
        <ul className="divide-y">
          {rows.map(([I, t, v]) => (
            <li key={t} className="flex items-center gap-3 py-3 text-sm"><I className="size-5 text-gold" /><span className="text-muted-foreground">{t}</span><span className="ms-auto font-medium">{v}</span></li>
          ))}
        </ul>
      </Panel>
      <Button variant="gold" size="lg" onClick={() => setUI({ support: true })}><MessageCircleMore /> گفتگو با پشتیبانی</Button>
    </InfoPage>
  );
}
