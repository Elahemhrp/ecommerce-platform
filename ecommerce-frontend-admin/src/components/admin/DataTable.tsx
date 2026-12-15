import { useEffect, useRef, type ReactNode } from "react";
import { AlertCircle, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableCell, TableHead } from "@/components/ui/table";
import { errorMessages } from "@/lib/admin/api";
import { cn } from "@/lib/utils";

/*
 * Responsive admin data-table kit.
 *  - Mobile (< md):  <MobileList> of <DataCard>s — no horizontal scrolling.
 *  - Desktop (≥ md): <DesktopTable> — primary column right-aligned, every other column centered.
 */

/** Smallest scale the table may shrink to before falling back to horizontal scroll. */
const MIN_FIT_SCALE = 0.78;

/**
 * Desktop table shell. Hidden on mobile where <MobileList> takes over.
 * Padding is tightened, and if the table is still wider than its card it is
 * scaled down (never below MIN_FIT_SCALE) so it fits without a horizontal scrollbar.
 */
export function DesktopTable({ children, className }: { children: ReactNode; className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const scroller = wrap.firstElementChild as HTMLElement | null;
    if (!scroller) return;

    let raf = 0;
    const fit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (wrap.clientWidth === 0) return; // hidden (mobile)
        scroller.style.zoom = "1";
        const avail = wrap.clientWidth;
        const need = scroller.scrollWidth;
        const scale = need > avail + 1 ? Math.max(MIN_FIT_SCALE, avail / need) : 1;
        scroller.style.zoom = scale === 1 ? "" : String(scale);
      });
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap); // card width changes (window resize, sidebar toggle)
    const mo = new MutationObserver(fit);
    mo.observe(scroller, { childList: true, subtree: true, characterData: true }); // rows loaded / changed
    document.fonts?.ready.then(fit);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className="hidden md:block [&_td]:px-2 [&_th]:px-2">
      <Table className={cn("w-full align-middle", className)}>{children}</Table>
    </div>
  );
}

/** Header cell: `primary` = the title/name column (right-aligned); all others are centered. */
export function Th({ primary, className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement> & { primary?: boolean }) {
  return <TableHead className={cn("whitespace-nowrap", primary ? "text-right" : "text-center", className)} {...props} />;
}

/** Body cell: `primary` = right-aligned, otherwise centered. */
export function Td({ primary, className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement> & { primary?: boolean }) {
  return <TableCell className={cn(primary ? "text-right" : "text-center", className)} {...props} />;
}

/** Center-aligns inline content (badges, buttons) inside a centered cell. */
export function CellRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-center justify-center gap-1.5", className)}>{children}</div>;
}

/** Edit/delete (or any icon) action group for desktop rows. */
export function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-center gap-1 [&_button]:rounded-lg [&_button]:p-2">{children}</div>;
}

/** Soft pill used for stock / status indicators in tables and cards. */
export function Pill({ tone = "neutral", children, className }: { tone?: "success" | "warning" | "info" | "danger" | "neutral" | "gold" | "navy"; children: ReactNode; className?: string }) {
  const tones: Record<string, string> = {
    success: "border-success/25 bg-success-soft text-success-strong",
    warning: "border-warning/30 bg-warning-soft text-warning-strong",
    info: "border-info/25 bg-info-soft text-info-strong",
    danger: "border-danger/25 bg-danger-soft text-danger-strong",
    neutral: "border-border bg-muted text-muted-foreground",
    gold: "border-transparent bg-gold-gradient text-primary-foreground",
    navy: "border-transparent bg-navy text-navy-foreground",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold", tones[tone], className)}>{children}</span>
  );
}

/* ───────────────────────── Mobile cards ───────────────────────── */

/** Wrapper for the mobile card list (hidden from md up). */
export function MobileList({ children }: { children: ReactNode }) {
  return <div className="p-3 md:hidden">{children}</div>;
}

/** Loading / empty / error states for the mobile list; renders `children` when there are rows. */
export function MobileState({
  loading,
  error,
  empty,
  onRetry,
  text = "موردی یافت نشد",
  children,
}: {
  loading?: boolean;
  error?: unknown;
  empty?: boolean;
  onRetry?: () => void;
  text?: string;
  children: ReactNode;
}) {
  if (loading)
    return (
      <>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="mb-3 rounded-2xl border bg-card p-4 shadow-sm">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="mt-4 h-16 w-full" />
            <Skeleton className="mt-4 h-10 w-full" />
          </div>
        ))}
      </>
    );
  if (error || empty) {
    const msgs = error ? errorMessages(error) : [];
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
        {error ? <AlertCircle className="h-8 w-8 text-danger" /> : <Inbox className="h-8 w-8" />}
        {error ? (
          <ul className="space-y-1 text-sm text-danger-strong">
            {msgs.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        ) : (
          <span className="text-sm">{text}</span>
        )}
        {!!error && onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            تلاش مجدد
          </Button>
        )}
      </div>
    );
  }
  return <>{children}</>;
}

/**
 * Data card.
 *  header:  [checkbox] title/subtitle ........ badge   (right → left)
 *  body:    <CardFields> 2-column mini grid
 *  footer:  <CardActions> touch-friendly buttons
 */
export function DataCard({
  checkbox,
  thumb,
  title,
  subtitle,
  badge,
  children,
  footer,
  selected,
  onClick,
}: {
  checkbox?: ReactNode;
  thumb?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <article
      onClick={onClick}
      data-state={selected ? "selected" : undefined}
      className={cn(
        "mb-3 rounded-2xl border border-border bg-card p-4 text-right shadow-sm last:mb-0",
        "data-[state=selected]:border-primary/50 data-[state=selected]:bg-accent/40",
        onClick && "cursor-pointer active:bg-muted/50",
      )}
    >
      <header className="flex items-start gap-3">
        {checkbox}
        {thumb}
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-bold leading-6">{title}</h3>
          {subtitle && <div className="mt-0.5 text-xs text-muted-foreground">{subtitle}</div>}
        </div>
        {badge && <div className="shrink-0">{badge}</div>}
      </header>
      {children}
      {footer}
    </article>
  );
}

/** 2-column mini grid of label → value pairs. Use `wide` for a full-row item. */
export function CardFields({ items }: { items: Array<{ label: string; value: ReactNode; wide?: boolean }> }) {
  return (
    <dl className="my-3 grid grid-cols-2 gap-3 border-y border-border/70 py-3">
      {items.map((it) => (
        <div key={it.label} className={cn("min-w-0 text-right", it.wide && "col-span-2")}>
          <dt className="text-[11px] text-muted-foreground">{it.label}</dt>
          <dd className="mt-0.5 break-words text-sm font-bold">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Footer action row; children are typically <Button className="flex-1 h-10">. */
export function CardActions({ children }: { children: ReactNode }) {
  return <footer className="flex items-center gap-2 [&>*]:h-10 [&>*]:flex-1 [&>*]:rounded-xl" onClick={(e) => e.stopPropagation()}>{children}</footer>;
}
