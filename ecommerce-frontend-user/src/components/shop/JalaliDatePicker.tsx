import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  JALALI_MONTHS, JALALI_WEEKDAYS, dateToIso, daysInJalaliMonth, formatJalaliIso, isoToDate,
  jalaliToDate, jalaliWeekIndex, toJalali, todayUtc,
} from "@/lib/jalali";
import { cn } from "@/lib/utils";

const toFa = (n: number | string) => String(n).replace(/\d/g, (c) => "۰۱۲۳۴۵۶۷۸۹"[Number(c)] ?? c);

/**
 * Date field with a Persian (Jalali) calendar popup. The value is a "YYYY-MM-DD" string,
 * the same format the API already expects, so it can replace a native date input directly.
 */
export function JalaliDatePicker({ value, onChange, placeholder = "انتخاب تاریخ", label }: {
  value: string; onChange: (iso: string) => void; placeholder?: string; label: string;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => toJalali(value ? isoToDate(value) : todayUtc()));

  const handleOpen = (next: boolean) => {
    setOpen(next);
    if (next) setView(toJalali(value ? isoToDate(value) : todayUtc()));
  };

  const shift = (d: number) =>
    setView((v) => {
      const m = v.jm + d;
      if (m < 1) return { jy: v.jy - 1, jm: 12, jd: 1 };
      if (m > 12) return { jy: v.jy + 1, jm: 1, jd: 1 };
      return { jy: v.jy, jm: m, jd: 1 };
    });

  const first = jalaliToDate(view.jy, view.jm, 1);
  const days = daysInJalaliMonth(view.jy, view.jm);
  const lead = jalaliWeekIndex(first);
  const todayIso = dateToIso(todayUtc());

  const pick = (iso: string) => { onChange(iso); setOpen(false); };

  return (
    <Popover open={open} onOpenChange={handleOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm focus:border-gold focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <span className={cn(!value && "text-muted-foreground")}>{value ? formatJalaliIso(value) : placeholder}</span>
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent dir="rtl" align="start" className="w-72 p-3 text-right">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" onClick={() => shift(-1)} aria-label="ماه قبل" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
            <ChevronRight className="size-4" />
          </button>
          <span className="text-sm font-bold">{JALALI_MONTHS[view.jm - 1]} {toFa(view.jy)}</span>
          <button type="button" onClick={() => shift(1)} aria-label="ماه بعد" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
            <ChevronLeft className="size-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
          {JALALI_WEEKDAYS.map((w) => <span key={w} className="py-1">{w}</span>)}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: lead }).map((_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }).map((_, i) => {
            const d = addOne(first, i);
            const iso = dateToIso(d);
            const selected = iso === value;
            const isToday = iso === todayIso;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => pick(iso)}
                aria-pressed={selected}
                className={cn(
                  "grid aspect-square place-items-center rounded-lg text-sm transition hover:bg-muted",
                  selected && "bg-gold font-bold text-gold-foreground hover:bg-gold/90",
                  !selected && isToday && "border border-gold font-bold",
                )}
              >
                {toFa(i + 1)}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between border-t pt-3 text-sm">
          <button type="button" onClick={() => pick(todayIso)} className="font-semibold text-gold hover:underline">امروز</button>
          <button type="button" onClick={() => { onChange(""); setOpen(false); }} className="flex items-center gap-1 text-muted-foreground hover:text-danger">
            <X className="size-3.5" /> پاک کردن
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

const addOne = (d: Date, n: number) => new Date(d.getTime() + n * 864e5);
