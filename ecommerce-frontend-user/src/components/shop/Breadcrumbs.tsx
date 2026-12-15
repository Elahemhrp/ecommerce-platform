import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export type Crumb = { label: string; to?: string; params?: Record<string, string> };

/** Semantic RTL breadcrumb trail. ChevronLeft points "forward" in RTL; the last crumb is the current page. */
export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <nav aria-label="مسیر صفحه" className={cn("text-right", className)}>
      <ol className="flex flex-wrap items-center gap-1 text-xs">
        {items.map((c, k) => {
          const last = k === items.length - 1;
          return (
            <li key={`${k}-${c.label}`} className="flex min-w-0 items-center gap-1">
              {c.to && !last
                ? <Link to={c.to as any} params={c.params as any} className="hover:text-gold">{c.label}</Link>
                : <span aria-current={last ? "page" : undefined} className={cn(last && "line-clamp-1 font-medium")}>{c.label}</span>}
              {!last && <ChevronLeft className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
