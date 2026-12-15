import { Loader2, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchPlaces, type PlaceHit } from "@/lib/geocode";

/** Search box shown above an editable map: type a place, press Enter, pick a result to move the pin there. */
export function MapSearch({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PlaceHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  const run = async () => {
    if (q.trim().length < 2) return;
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setBusy(true); setFailed(false);
    try {
      const r = await searchPlaces(q, c.signal);
      if (!c.signal.aborted) setHits(r);
    } catch {
      if (!c.signal.aborted) { setFailed(true); setHits(null); }
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  };

  return (
    <div role="search" className="space-y-1.5">
      <div className="flex gap-2">
        <Input
          value={q} onChange={(e) => setQ(e.target.value)} aria-label="جستجو روی نقشه"
          placeholder="جستجوی شهر، محله یا خیابان (مثلا اردبیل)"
          // Enter must not submit a surrounding form.
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); void run(); } }}
        />
        <Button type="button" variant="outline" size="icon" className="shrink-0" disabled={busy || q.trim().length < 2} onClick={() => void run()} aria-label="جستجو">
          {busy ? <Loader2 className="animate-spin" /> : <Search />}
        </Button>
      </div>
      <div aria-live="polite">
        {failed && <p className="text-xs text-danger">جستجو انجام نشد؛ اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>}
        {hits && hits.length === 0 && <p className="text-xs text-muted-foreground">نتیجه‌ای پیدا نشد؛ نام را ساده‌تر یا کامل‌تر بنویسید.</p>}
        {hits && hits.length > 0 && (
          <ul className="max-h-44 overflow-y-auto rounded-xl border bg-card text-sm">
            {hits.map((h) => (
              <li key={`${h.lat},${h.lng},${h.name}`} className="border-b last:border-b-0">
                <button type="button" className="block w-full px-3 py-2 text-right hover:bg-muted" onClick={() => { onPick(h.lat, h.lng); setHits(null); }}>{h.name}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
