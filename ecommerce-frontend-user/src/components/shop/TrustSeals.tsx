import { BadgeCheck, CheckCircle2, ExternalLink, Globe, Lock, ShieldCheck, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { setUI, useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

/** Store licence details shown in the trust modal. Replace with the official values issued by enamad.ir / samandehi.ir. */
export const TRUST = {
  owner: "زرین‌شاپ",
  enamadId: "۱۲۳۴۵۶",
  samandehiId: "۱۴۰۴۰۱۲۳۴۵",
  issued: "۱۴۰۴/۰۲/۱۵",
  validUntil: "۱۴۰۶/۰۲/۱۵",
  enamadUrl: "https://enamad.ir",
};

const starPts = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

export function EnamadEmblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="30" fill="var(--card)" stroke="var(--info)" strokeWidth="2.5" />
      <path d="M32 14 46 20v11c0 9-6 15.5-14 19-8-3.5-14-10-14-19V20Z" fill="var(--info)" />
      <path d="m25 32 5 5 9-10" fill="none" stroke="var(--card)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (Math.PI / 180) * (30 + i * 30);
        return <polygon key={i} points={starPts(32 + 23 * Math.cos(a), 32 + 23 * Math.sin(a), 3.4)} fill="var(--gold)" />;
      })}
    </svg>
  );
}

export function SamandehiEmblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="30" fill="var(--navy)" />
      <circle cx="32" cy="32" r="24" fill="none" stroke="var(--gold)" strokeWidth="1.5" strokeDasharray="2 3" />
      <path d="M18 40c-4-8-2-16 4-21M46 40c4-8 2-16-4-21" fill="none" stroke="var(--gold)" strokeWidth="2.4" strokeLinecap="round" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <ellipse cx={17 + i * 1.6} cy={36 - i * 6} rx="3.4" ry="1.6" transform={`rotate(-50 ${17 + i * 1.6} ${36 - i * 6})`} fill="var(--gold)" />
          <ellipse cx={47 - i * 1.6} cy={36 - i * 6} rx="3.4" ry="1.6" transform={`rotate(50 ${47 - i * 1.6} ${36 - i * 6})`} fill="var(--gold)" />
        </g>
      ))}
      <rect x="24" y="22" width="16" height="20" rx="2.5" fill="var(--navy-foreground)" />
      <path d="M27.5 28h9M27.5 32h9M27.5 36h5.5" stroke="var(--navy)" strokeWidth="1.8" strokeLinecap="round" />
      <polygon points={starPts(32, 49, 3.6)} fill="var(--gold)" />
    </svg>
  );
}

export function ZarinpalEmblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="30" fill="var(--gold)" />
      <circle cx="32" cy="32" r="25" fill="none" stroke="var(--gold-foreground)" strokeOpacity=".5" strokeWidth="1.2" />
      <path d="M32 13 47 19v11.5c0 9.5-6.4 16-15 19.5-8.6-3.5-15-10-15-19.5V19Z" fill="var(--navy)" />
      <rect x="24.5" y="29" width="15" height="11.5" rx="2.2" fill="var(--gold)" />
      <path d="M27.5 29v-3a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="var(--gold)" strokeWidth="2.6" />
      <circle cx="32" cy="34.5" r="1.8" fill="var(--navy)" />
    </svg>
  );
}

export const SEALS = [
  { key: "enamad", Emblem: EnamadEmblem, title: "نماد اعتماد الکترونیکی", sub: "اینماد · ۵ ستاره" },
  { key: "samandehi", Emblem: SamandehiEmblem, title: "نشان ملی ثبت", sub: "ساماندهی رسانه‌های دیجیتال" },
  { key: "zarinpal", Emblem: ZarinpalEmblem, title: "پرداخت امن زرین‌پال", sub: "ZarinpalVerified" },
] as const;

const openSeal = () => setUI({ menu: null, enamad: true });

/** Footer column: three glass cards on the navy footer. */
export function FooterSeals() {
  return (
    <div>
      <p className="mb-3 font-bold">نمادهای اعتماد و مجوزها</p>
      <div className="grid grid-cols-3 gap-2">
        {SEALS.map(({ key, Emblem, title, sub }) => (
          <button key={key} onClick={openSeal} aria-label={`استعلام ${title}`}
            className="group flex flex-col items-center gap-1.5 rounded-2xl border border-navy-foreground/15 bg-navy-foreground/95 p-2.5 text-center text-navy shadow-card transition hover:-translate-y-0.5 hover:shadow-gold">
            <Emblem className="size-12 transition group-hover:scale-105" />
            <span className="text-[11px] font-bold leading-4">{title}</span>
            <span className="text-[10px] leading-3 opacity-60">{sub}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Sidebar drawer card. */
export function TrustBox() {
  return (
    <div className="rounded-2xl border bg-muted/50 p-3">
      <p className="mb-2.5 flex items-center gap-1.5 text-sm font-bold"><ShieldCheck className="size-4 text-gold" /> مجوزها و نماد اعتماد الکترونیکی</p>
      <div className="grid grid-cols-3 gap-2">
        {SEALS.map(({ key, Emblem, title }) => (
          <button key={key} onClick={openSeal} aria-label={`استعلام ${title}`} className="flex flex-col items-center gap-1 rounded-xl border bg-card p-2 text-center transition hover:border-gold">
            <Emblem className="size-11" />
            <span className="text-[10px] font-medium leading-4">{title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
      <span className="flex items-center gap-2 text-muted-foreground">{icon}{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}

export function EnamadDialog() {
  const open = useUI((s) => s.enamad);
  const [host, setHost] = useState("");
  useEffect(() => { if (open) setHost(window.location.host); }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => setUI({ enamad: o })}>
      <DialogContent dir="rtl" className="max-h-[92vh] overflow-y-auto rounded-3xl p-0 sm:max-w-md [&>button.absolute]:text-navy-foreground [&>button.absolute]:opacity-90">
        <div className="hero-surface rounded-t-3xl px-6 pb-6 pt-8 text-center">
          <EnamadEmblem className="mx-auto size-20 drop-shadow-lg" />
          <DialogHeader className="mt-3 sm:text-center">
            <DialogTitle className="text-base leading-7">استعلام اصالت نماد اعتماد الکترونیکی (اینماد)</DialogTitle>
            <DialogDescription className="text-navy-foreground/70">مرکز توسعه تجارت الکترونیکی</DialogDescription>
          </DialogHeader>
          <div className="mt-3 flex justify-center gap-1" dir="ltr" aria-label="۵ ستاره">
            {[1, 2, 3, 4, 5].map((i) => <Star key={i} className="size-5 fill-gold text-gold" />)}
          </div>
        </div>
        <div className="px-6 pb-6">
          <div className="divide-y">
            <Row icon={<BadgeCheck className="size-4" />} label="نام کسب‌وکار">{TRUST.owner}</Row>
            <Row icon={<CheckCircle2 className="size-4" />} label="وضعیت نماد">
              <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-xs text-success"><span className="size-1.5 rounded-full bg-success" /> فعال</span>
            </Row>
            <Row icon={<Star className="size-4" />} label="سطح اعتبار">پنج ستاره</Row>
            <Row icon={<Globe className="size-4" />} label="دامنه">
              <span className="inline-flex items-center gap-1"><bdi dir="ltr" className="font-mono text-xs">{host || "—"}</bdi><CheckCircle2 className="size-4 text-success" /></span>
            </Row>
            <Row icon={<ShieldCheck className="size-4" />} label="شناسه نماد">{TRUST.enamadId}</Row>
            <Row icon={<ShieldCheck className="size-4" />} label="تاریخ اعطا / اعتبار">{TRUST.issued} تا {TRUST.validUntil}</Row>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2 rounded-2xl border p-2.5">
              <ZarinpalEmblem className="size-10 shrink-0" />
              <div className="text-xs"><p className="font-bold">درگاه امن زرین‌پال</p><p className="flex items-center gap-1 text-success"><Lock className="size-3" /> تایید شده</p></div>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border p-2.5">
              <SamandehiEmblem className="size-10 shrink-0" />
              <div className="text-xs"><p className="font-bold">نشان ساماندهی</p><p className="text-muted-foreground">{TRUST.samandehiId}</p></div>
            </div>
          </div>
          <a href={TRUST.enamadUrl} target="_blank" rel="noreferrer" className={cn("mt-4 flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm hover:border-gold hover:text-gold")}>
            مشاهده در سامانه رسمی اینماد <ExternalLink className="size-3.5" />
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
