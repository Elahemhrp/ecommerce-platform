import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { normalizeDigits, toFa } from "@/lib/admin/format";
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  formatJalali,
  jalaliMonthLength,
  jalaliToIso,
  jalaliWeekday,
  parseIso,
  todayJalali,
  type JDate,
} from "@/lib/admin/jalali";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Persian (Jalali / Shamsi) date picker. Always RTL, always opens downward.
 *
 * The value stays a Gregorian ISO string so API payloads are unchanged:
 *  - date only   → "YYYY-MM-DD"
 *  - `withTime`  → "YYYY-MM-DDTHH:mm" (same shape as <input type="datetime-local">)
 */
export function JalaliDatePicker({
  value,
  onChange,
  withTime = false,
  placeholder,
  className,
  ariaLabel,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  withTime?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const parsed = useMemo(() => parseIso(value), [value]);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<{ jy: number; jm: number }>(() => {
    const d = parsed?.date ?? todayJalali();
    return { jy: d.jy, jm: d.jm };
  });
  const [time, setTime] = useState({ h: parsed?.hour ?? 23, m: parsed?.minute ?? 59 });
  const [hText, setHText] = useState(pad(time.h));
  const [mText, setMText] = useState(pad(time.m));

  // Every time the popup opens, jump to the selected month (or today) and sync the time boxes.
  useEffect(() => {
    if (!open) return;
    const d = parsed?.date ?? todayJalali();
    setView({ jy: d.jy, jm: d.jm });
    const h = parsed?.hour ?? time.h;
    const m = parsed?.minute ?? time.m;
    setTime({ h, m });
    setHText(pad(h));
    setMText(pad(m));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const today = todayJalali();
  const selected = parsed?.date ?? null;
  const len = jalaliMonthLength(view.jy, view.jm);
  const offset = jalaliWeekday(view.jy, view.jm, 1); // empty cells before day 1 (week starts Saturday)

  const emit = (d: JDate, h = time.h, m = time.m) => {
    const iso = jalaliToIso(d.jy, d.jm, d.jd);
    onChange(withTime ? `${iso}T${pad(h)}:${pad(m)}` : iso);
  };

  const shiftMonth = (delta: number) =>
    setView((v) => {
      const idx = v.jy * 12 + (v.jm - 1) + delta;
      return { jy: Math.floor(idx / 12), jm: (((idx % 12) + 12) % 12) + 1 };
    });

  const pickDay = (jd: number) => {
    emit({ jy: view.jy, jm: view.jm, jd });
    if (!withTime) setOpen(false);
  };

  const commitTime = (hRaw: string, mRaw: string) => {
    const h = Math.min(23, Math.max(0, Number(hRaw) || 0));
    const m = Math.min(59, Math.max(0, Number(mRaw) || 0));
    setTime({ h, m });
    setHText(pad(h));
    setMText(pad(m));
    if (selected) emit(selected, h, m);
  };

  const label = parsed
    ? `${toFa(formatJalali(parsed.date))}${withTime ? `  —  ${toFa(`${pad(parsed.hour)}:${pad(parsed.minute)}`)}` : ""}`
    : null;

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          dir="rtl"
          className={cn(
            "flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-input bg-card px-3.5 py-1 text-right text-sm shadow-xs transition-[color,box-shadow,border-color] focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70",
            !label && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate">{label ?? placeholder ?? (withTime ? "انتخاب تاریخ و ساعت" : "انتخاب تاریخ")}</span>
          <CalendarDays className="h-4 w-4 shrink-0 opacity-60" />
        </button>
      </PopoverTrigger>
      {/* Always opens downward (no flipping up); if the space below is short, the popup scrolls inside itself. */}
      <PopoverContent
        side="bottom"
        align="center"
        avoidCollisions={false}
        collisionPadding={12}
        className="w-72 max-h-[max(14rem,var(--radix-popover-content-available-height))] overflow-y-auto p-3 text-right"
      >
        {/* Year / month navigation */}
        <div className="mb-2 flex items-center justify-between gap-1">
          <div className="flex items-center">
            <NavBtn label="سال قبل" onClick={() => setView((v) => ({ ...v, jy: v.jy - 1 }))}>
              <ChevronsRight className="h-4 w-4" />
            </NavBtn>
            <NavBtn label="ماه قبل" onClick={() => shiftMonth(-1)}>
              <ChevronRight className="h-4 w-4" />
            </NavBtn>
          </div>
          <div className="select-none text-sm font-bold">
            {JALALI_MONTHS[view.jm - 1]} {toFa(view.jy)}
          </div>
          <div className="flex items-center">
            <NavBtn label="ماه بعد" onClick={() => shiftMonth(1)}>
              <ChevronLeft className="h-4 w-4" />
            </NavBtn>
            <NavBtn label="سال بعد" onClick={() => setView((v) => ({ ...v, jy: v.jy + 1 }))}>
              <ChevronsLeft className="h-4 w-4" />
            </NavBtn>
          </div>
        </div>

        {/* Weekday header (Saturday first) */}
        <div className="grid grid-cols-7 text-center text-[11px] text-muted-foreground">
          {JALALI_WEEKDAYS_SHORT.map((w, i) => (
            <div key={w} className={cn("py-1", i === 6 && "text-danger")}>
              {w}
            </div>
          ))}
        </div>

        {/* Days */}
        <div className="grid grid-cols-7 gap-y-0.5 text-center">
          {Array.from({ length: offset }).map((_, i) => (
            <div key={`e${i}`} />
          ))}
          {Array.from({ length: len }).map((_, i) => {
            const d = i + 1;
            const isSel = !!selected && selected.jy === view.jy && selected.jm === view.jm && selected.jd === d;
            const isToday = today.jy === view.jy && today.jm === view.jm && today.jd === d;
            const isFriday = (offset + i) % 7 === 6;
            return (
              <button
                key={d}
                type="button"
                onClick={() => pickDay(d)}
                className={cn(
                  "mx-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-sm transition-colors hover:bg-accent",
                  isFriday && "text-danger",
                  isToday && !isSel && "border border-primary/60 font-bold",
                  isSel && "bg-primary font-bold text-primary-foreground hover:bg-primary",
                )}
              >
                {toFa(d)}
              </button>
            );
          })}
        </div>

        {/* Time (only for date-time fields) */}
        {withTime && (
          <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
            <span className="text-xs font-semibold text-foreground/80">ساعت</span>
            <div dir="ltr" className="flex items-center gap-1">
              <TimeBox value={hText} onChange={setHText} onCommit={() => commitTime(hText, mText)} ariaLabel="ساعت" />
              <span className="font-bold">:</span>
              <TimeBox value={mText} onChange={setMText} onCommit={() => commitTime(hText, mText)} ariaLabel="دقیقه" />
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs"
            onClick={() => {
              setView({ jy: today.jy, jm: today.jm });
              emit(today);
              if (!withTime) setOpen(false);
            }}
          >
            امروز
          </Button>
          <div className="flex items-center gap-1">
            {withTime && (
              <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => setOpen(false)}>
                تأیید
              </Button>
            )}
            {value && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs text-danger"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                پاک کردن
              </Button>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function NavBtn({ children, onClick, label }: { children: ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      {children}
    </button>
  );
}

function TimeBox({ value, onChange, onCommit, ariaLabel }: { value: string; onChange: (v: string) => void; onCommit: () => void; ariaLabel: string }) {
  return (
    <input
      inputMode="numeric"
      aria-label={ariaLabel}
      value={toFa(value)}
      maxLength={2}
      onChange={(e) => onChange(normalizeDigits(e.target.value).replace(/\D/g, "").slice(0, 2))}
      onBlur={onCommit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onCommit();
        }
      }}
      className="h-8 w-11 rounded-lg border border-input bg-card text-center text-sm focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
    />
  );
}
