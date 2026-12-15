import { createFileRoute, Link } from "@tanstack/react-router";
import { InfoPage } from "@/components/shop/InfoPage";
import { Panel } from "@/components/shop/bits";
import { FAQ } from "@/lib/faq-data";
import { breadcrumbLd, faqLd, seoHead, SITE_NAME, titles } from "@/lib/seo";

export const Route = createFileRoute("/faq")({
  head: () => seoHead({
    title: titles.page("سوالات متداول"),
    description: `پاسخ کوتاه به پرسش‌های رایج خرید از ${SITE_NAME}: هزینه و زمان ارسال، گارانتی و اصالت کالا، پرداخت، مرجوعی و آدرس‌های ذخیره‌شده.`,
    path: "/faq",
    jsonLd: [faqLd(FAQ), breadcrumbLd([{ name: "خانه", path: "/" }, { name: "سوالات متداول", path: "/faq" }])],
  }),
  component: Faq,
});

function Faq() {
  return (
    <InfoPage title="سوالات متداول" sub="پاسخ پرسش‌های رایج درباره خرید، ارسال و گارانتی">
      {FAQ.map((f) => (
        <Panel key={f.q}>
          <details className="group">
            <summary className="cursor-pointer list-none font-bold leading-7 marker:hidden">
              <h2 className="inline text-base">{f.q}</h2>
            </summary>
            <p className="mt-3 text-sm leading-8 text-muted-foreground">{f.a}</p>
          </details>
        </Panel>
      ))}
      <p className="text-sm text-muted-foreground">پاسخ سوالتان را پیدا نکردید؟ <Link to="/contact" className="text-gold underline">با ما تماس بگیرید</Link>.</p>
    </InfoPage>
  );
}
