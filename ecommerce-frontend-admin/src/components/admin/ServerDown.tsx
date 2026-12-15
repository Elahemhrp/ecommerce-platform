import { useCallback, useEffect, useRef, useState } from "react";
import { ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/admin/common";
import { pingServer } from "@/lib/admin/server-status";
import { cn } from "@/lib/utils";

const POLL_MS = 8000;

/**
 * کارت «سرور در دسترس نیست».
 * هر چند ثانیه خودش وضعیت سرور را می‌سنجد و به‌محض برگشتن سرور `onRecover` را صدا می‌زند؛
 * دکمهٔ «تلاش مجدد» هم همین بررسی را دستی انجام می‌دهد.
 * `fullScreen`: وقتی هنوز پوستهٔ پنل (سایدبار) بالا نیامده، کل صفحه را می‌گیرد.
 */
export function ServerDown({ onRecover, fullScreen = false }: { onRecover: () => void; fullScreen?: boolean }) {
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
    <div role="alert" className={cn("flex items-center justify-center p-4", fullScreen ? "min-h-screen bg-background" : "min-h-[60vh]")}>
      <div className="max-w-md rounded-2xl border bg-card p-8 text-center shadow-elegant">
        <ShieldX className="mx-auto h-12 w-12 text-danger" />
        <h1 className="mt-3 text-lg font-bold">سرور در دسترس نیست</h1>
        <p className="mt-2 text-sm text-muted-foreground">ارتباط با سرور برقرار نشد. اتصال اینترنت یا روشن بودن سرور را بررسی کنید.</p>
        {failed && <p className="mt-2 text-xs text-danger">هنوز ارتباط با سرور برقرار نشد.</p>}
        <div className="mt-5 flex justify-center">
          <Button variant="gold" disabled={checking} onClick={() => void check(true)}>
            {checking && <Spinner />}
            تلاش مجدد
          </Button>
        </div>
      </div>
    </div>
  );
}
