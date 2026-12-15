import { ImageOff } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Category thumbnail that falls back to an icon when the image is missing or fails to load. */
export function CatThumb({ src, className }: { src?: string | undefined; className?: string }) {
  const [bad, setBad] = useState(false);
  if (!src || bad) {
    return <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground", className)}><ImageOff className="size-1/2" /></span>;
  }
  return <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} className={cn("shrink-0 rounded-lg object-cover", className)} />;
}
