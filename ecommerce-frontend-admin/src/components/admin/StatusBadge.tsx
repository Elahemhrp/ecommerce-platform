import { Badge } from "@/components/ui/badge";
import type { Tone } from "@/lib/admin/labels";
import { cn } from "@/lib/utils";

export function ToneBadge({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <Badge variant={tone} className={cn("whitespace-nowrap font-medium", className)}>
      {children}
    </Badge>
  );
}

export function MapBadge({
  map,
  value,
  className,
}: {
  map: Record<string, { label: string; tone: Tone }>;
  value?: string | null;
  className?: string;
}) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  const item = map[value] ?? { label: value, tone: "neutral" as Tone };
  return (
    <ToneBadge tone={item.tone} className={className}>
      {item.label}
    </ToneBadge>
  );
}

export function ActiveBadge({ active, on = "فعال", off = "غیرفعال" }: { active: boolean; on?: string; off?: string }) {
  return <ToneBadge tone={active ? "success" : "danger"}>{active ? on : off}</ToneBadge>;
}
