import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { pingServer } from "@/lib/server-status";

const POLL_MS = 8000;

/**
 * کارت «سرور در دسترس نیست».
 * هر چند ثانیه خودش وضعیت سرور را می‌سنجد و به‌محض برگشتن سرور `onRecover` را صدا می‌زند؛
 * دکمهٔ «تلاش مجدد» هم همین بررسی را دستی انجام می‌دهد.
 */
export function ServerDown({ onRecover }: { onRecover: () => void }) {
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);
  const recover = useRef(onRecover);
  recover.current = onRecover;

  const check = useCallback(async (manual: boolean) => {
    if (manual) {
      setChecking(true);
      setFailed(false);
    }
    const ok = await pingServer();
    if (ok) recover.current();
    else if (manual) setFailed(true);
    if (manual) setChecking(false);
  }, []);

  useEffect(() => {
    const auto = () => void check(false);
    const id = setInterval(auto, POLL_MS);
    window.addEventListener("online", auto);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", auto);
    };
  }, [check]);

  return (
    <div role="alert" className="flex min-h-screen w-full items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-[2rem] border bg-card p-8 text-center shadow-2xl shadow-black/10 sm:p-10">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-danger/10 text-danger">
          <ServerCrashIcon className="size-8" />
        </div>
        <h1 className="mt-5 text-xl font-extrabold text-card-foreground">ارتباط با زرین‌شاپ برقرار نشد</h1>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          الان نمی‌توانیم اطلاعات سایت را بارگذاری کنیم. لطفاً اتصال اینترنت خود را بررسی کنید و چند لحظه بعد دوباره تلاش کنید.
          نگران نباشید؛ این مشکل موقتی است و معمولاً زود برطرف می‌شود.
        </p>
        {failed && <p className="mt-3 text-xs text-danger">هنوز ارتباط با سرور برقرار نشده.</p>}
        <div className="mt-6 flex justify-center">
          <Button variant="gold" size="lg" className="rounded-full px-8" disabled={checking} onClick={() => void check(true)}>
            تلاش مجدد
            <RefreshCw className={checking ? "size-4 animate-spin" : "size-4"} />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** آیکون سرور با رعد (هم‌شکل ServerCrash در Lucide) */
function ServerCrashIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M6 10H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-1" />
      <path d="M6 14H5a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-1" />
      <path d="M6 6h.01" />
      <path d="M6 18h.01" />
      <path d="m13 6-4 6h6l-4 6" />
    </svg>
  );
}
