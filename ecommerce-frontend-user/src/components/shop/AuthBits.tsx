import { Link } from "@tanstack/react-router";
import { Crown } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { faNum } from "@/lib/format";

export function AuthShell({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <div className="rounded-3xl border bg-card p-6 shadow-card sm:p-8">
        <div className="mb-6 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-navy text-gold"><Crown /></span>
          <h1 className="mt-3 text-2xl font-black">{title}</h1>
          {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
        </div>
        {children}
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground"><Link to="/">بازگشت به فروشگاه</Link></p>
    </div>
  );
}

/** Tracks OTP expiry (120s) and resend cooldown (60s). */
export function useOtpTimer() {
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [expires, setExpires] = useState(120);
  const [, tick] = useState(0);
  useEffect(() => { if (!sentAt) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [sentAt]);
  const elapsed = sentAt ? Math.floor((Date.now() - sentAt) / 1000) : 0;
  return {
    sent: !!sentAt,
    start: (exp = 120) => { setExpires(exp); setSentAt(Date.now()); },
    reset: () => setSentAt(null),
    // Before the first send there is nothing to wait for (previously cooldown started at 60s and the button was dead).
    remaining: sentAt ? Math.max(0, expires - elapsed) : 0,
    cooldown: sentAt ? Math.max(0, 60 - elapsed) : 0,
  };
}

export const mmss = (s: number) => `${faNum(Math.floor(s / 60))}:${faNum(String(s % 60).padStart(2, "0")).padStart(2, "۰")}`;
