import { Children, type ReactNode } from "react";
import { AlertCircle, Inbox, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { errorMessages } from "@/lib/admin/api";
import { cn } from "@/lib/utils";
import { initials, toFa } from "@/lib/admin/format";

export function PageHeader({ title, description, icon, actions }: { title: string; description?: string; icon?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 text-right sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-center gap-3">
        {icon && <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-gold shadow-elegant">{icon}</div>}
        <div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function TableLoading({ cols, rows = 6 }: { cols: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <TableRow key={i}>
          {Array.from({ length: cols }).map((__, j) => (
            <TableCell key={j}>
              <Skeleton className="h-4 w-full max-w-32" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}

export function TableEmpty({ cols, error, onRetry, text = "موردی یافت نشد" }: { cols: number; error?: unknown; onRetry?: () => void; text?: string }) {
  const msgs = error ? errorMessages(error) : [];
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={cols} className="py-14 text-center">
        <div className="flex flex-col items-center gap-2 text-muted-foreground">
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
          {error && onRetry ? (
            <Button size="sm" variant="outline" onClick={onRetry}>
              تلاش مجدد
            </Button>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("overflow-hidden rounded-xl border bg-card shadow-sm", className)}>{children}</div>;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin", className)} />;
}

export function Avatar({ user, size = "md" }: { user?: { firstName?: string; lastName?: string; avatar?: string | null } | null; size?: "sm" | "md" | "lg" | "xl" }) {
  const s = size === "sm" ? "h-7 w-7 text-[11px]" : size === "lg" ? "h-14 w-14 text-lg" : size === "xl" ? "h-20 w-20 text-2xl sm:h-24 sm:w-24 sm:text-3xl" : "h-9 w-9 text-xs";
  if (user?.avatar) return <img src={user.avatar} alt="" className={cn("rounded-full object-cover", s)} />;
  return (
    <div className={cn("flex shrink-0 items-center justify-center rounded-full bg-navy font-bold text-gold", s)}>{initials(user)}</div>
  );
}

export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-start gap-3 border-b border-dashed py-2 text-right text-sm last:border-0">
      <span className="w-28 shrink-0 text-right text-muted-foreground">{label}</span>
      <span className="min-w-0 flex-1 break-words text-right font-medium">{children}</span>
    </div>
  );
}

/**
 * Monospace token for ids / emails / slugs. Pass `fa` for values that are numbers to a human
 * (order ids, phone numbers, tracking codes) so they render in Persian digits.
 */
export function Mono({ children, className, fa }: { children: ReactNode; className?: string; fa?: boolean }) {
  // JSX like `#{id}` yields an array of text nodes, so map over every child.
  const content = fa ? Children.map(children, (c) => (typeof c === "string" || typeof c === "number" ? toFa(c) : c)) : children;
  return <span className={cn("ltr-nums font-mono text-xs", className)}>{content}</span>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "تایید",
  onConfirm,
  loading,
  destructive = true,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  loading?: boolean;
  destructive?: boolean;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>انصراف</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            disabled={loading}
            className={destructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
          >
            {loading && <Spinner />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function MapEmbed({ lat, lng, className }: { lat?: number | null; lng?: number | null; className?: string }) {
  if (lat == null || lng == null) return <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">مختصات ثبت نشده است</div>;
  const d = 0.01;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d}%2C${lat - d}%2C${lng + d}%2C${lat + d}&layer=mapnik&marker=${lat}%2C${lng}`;
  return (
    <div className={cn("overflow-hidden rounded-lg border", className)}>
      <iframe title="نقشه موقعیت" src={src} className="h-48 w-full" loading="lazy" />
      <a
        href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`}
        target="_blank"
        rel="noreferrer"
        className="block bg-muted px-3 py-1.5 text-center text-xs text-primary hover:underline"
      >
        مشاهده روی نقشه — <span className="ltr-nums">{lat}, {lng}</span>
      </a>
    </div>
  );
}
