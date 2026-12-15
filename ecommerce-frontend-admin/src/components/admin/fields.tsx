import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, Filter, RotateCcw, Search, AlertTriangle, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { formatDateOnly, formatNumber, normalizeDigits, toFa } from "@/lib/admin/format";
import { JalaliDatePicker } from "@/components/admin/JalaliDatePicker";

export function Field({
  label,
  children,
  hint,
  error,
  required,
  className,
  counter,
}: {
  label: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  className?: string;
  counter?: { value: number; max: number };
}) {
  return (
    <div className={cn("text-right", className)}>
      {/* label + required asterisk together on the right; counter on the far left */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <Label className="inline-flex items-center gap-1 text-right text-xs font-semibold text-foreground/80">
          {label}
          {required && <span className="text-danger">*</span>}
        </Label>
        {counter && (
          <span dir="rtl" className={cn("text-[11px] tabular-nums", counter.value > counter.max ? "text-danger" : "text-muted-foreground")}>
            {formatNumber(counter.value)} / {formatNumber(counter.max)}
          </span>
        )}
      </div>
      {children}
      {error ? (
        <p className="mt-1.5 text-right text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-right text-xs leading-5 text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

const ALL = "__all__";

export interface Opt {
  value: string;
  label: string;
}

/** shadcn Select that supports "" (همه) as a value. */
export function SelectField({
  value,
  onChange,
  options,
  placeholder = "همه",
  allLabel,
  disabled,
  className,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Opt[];
  placeholder?: string;
  allLabel?: string | false;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const includeAll = allLabel !== false;
  return (
    <Select value={value === "" ? (includeAll ? ALL : undefined) : value} onValueChange={(v) => onChange(v === ALL ? "" : v)} disabled={disabled}>
      <SelectTrigger className={cn("bg-card", className)} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {includeAll && <SelectItem value={ALL}>{allLabel || "همه"}</SelectItem>}
        {options.filter((o) => o.value !== "").map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function mapOptions(map: Record<string, string | { label: string }>): Opt[] {
  return Object.entries(map).map(([value, v]) => ({ value, label: typeof v === "string" ? v : v.label }));
}

export function DateRangeField({
  label,
  from,
  to,
  onChange,
}: {
  label: string;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const invalid = from && to && from > to;
  return (
    <Field label={label} error={invalid ? "تاریخ شروع بعد از پایان است" : null} hint={from || to ? `${from ? formatDateOnly(from) : "…"} تا ${to ? formatDateOnly(to) : "…"}` : undefined}>
      <div className="grid grid-cols-2 gap-2">
        <JalaliDatePicker value={from} onChange={(x) => onChange(x, to)} placeholder="از تاریخ" ariaLabel={`${label} از`} />
        <JalaliDatePicker value={to} onChange={(x) => onChange(from, x)} placeholder="تا تاریخ" ariaLabel={`${label} تا`} />
      </div>
    </Field>
  );
}

/**
 * Numeric text input that always *displays* Persian digits while keeping English digits in state,
 * so `parseNum` / API payloads stay untouched. Accepts Persian, Arabic and English digits as input.
 */
export function NumberInput({
  value,
  onChange,
  placeholder,
  className,
  decimal,
  disabled,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  decimal?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <Input
      inputMode={decimal ? "decimal" : "numeric"}
      value={toFa(value)}
      placeholder={placeholder ? toFa(placeholder) : undefined}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn("text-right", className)}
      onChange={(e) => onChange(normalizeDigits(e.target.value))}
    />
  );
}

export function NumberRangeField({
  label,
  min,
  max,
  onChange,
  placeholder = ["حداقل", "حداکثر"],
}: {
  label: string;
  min: string;
  max: string;
  onChange: (min: string, max: string) => void;
  placeholder?: [string, string];
}) {
  return (
    <Field label={label}>
      <div className="grid grid-cols-2 gap-2">
        <NumberInput value={min} placeholder={placeholder[0]} onChange={(v) => onChange(v, max)} className="bg-card" ariaLabel={`${label} — حداقل`} />
        <NumberInput value={max} placeholder={placeholder[1]} onChange={(v) => onChange(min, v)} className="bg-card" ariaLabel={`${label} — حداکثر`} />
      </div>
    </Field>
  );
}

/** Debounced search input. */
export function SearchInput({
  value,
  onChange,
  placeholder = "جستجو…",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (local !== value) onChange(local);
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local]);
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={local} onChange={(e) => setLocal(e.target.value)} placeholder={placeholder} className="bg-card ps-10 pe-10" />
      {local && (
        <button
          type="button"
          onClick={() => {
            setLocal("");
            onChange("");
          }}
          className="absolute end-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          aria-label="پاک کردن جستجو"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function SwitchField({ label, checked, onChange, hint, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-muted/50 p-4 text-right",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <span className="min-w-0 flex-1 text-right">
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{hint}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} className="shrink-0" />
    </label>
  );
}

/** Collapsible filter panel with search on top, active filter count and reset. */
export function FilterCard({
  search,
  children,
  activeCount,
  onReset,
  errors,
  extra,
}: {
  search?: ReactNode;
  children: ReactNode;
  activeCount: number;
  onReset: () => void;
  errors?: string[];
  extra?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-2xl border bg-card text-right shadow-sm [&_input:not([type=checkbox])]:h-10 [&_[role=combobox]]:h-10"
    >
      <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
        <div className="flex-1">{search}</div>
        <div className="flex items-center gap-2">
          {extra}
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm" className="h-10 rounded-xl">
              <Filter />
              فیلترها
              {activeCount > 0 && (
                <span className="rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">{formatNumber(activeCount)}</span>
              )}
              <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
            </Button>
          </CollapsibleTrigger>
          {activeCount > 0 && (
            <Button variant="ghost" size="sm" className="h-10 rounded-xl" onClick={onReset}>
              <RotateCcw />
              پاک کردن
            </Button>
          )}
        </div>
      </div>
      <CollapsibleContent>
        <div className="grid grid-cols-1 gap-3 border-t bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
      </CollapsibleContent>
      {errors && errors.length > 0 && (
        <div className="flex items-start gap-2 border-t bg-danger-soft px-3 py-2 text-xs text-danger-strong">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <ul className="space-y-0.5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
    </Collapsible>
  );
}
