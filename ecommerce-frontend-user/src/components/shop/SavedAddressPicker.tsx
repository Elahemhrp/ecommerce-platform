import { Check, MapPin, Plus } from "lucide-react";
import { faDigits } from "@/lib/format";
import type { SavedAddress } from "@/lib/address-book";
import { cn } from "@/lib/utils";
import { Pill } from "./bits";

/**
 * The user's saved addresses as selectable cards. Clicking a card fills the address form
 * (the parent does the filling); the last card clears the form for a new address.
 */
export function SavedAddressPicker({ list, selectedId, onPick, onNew }: {
  list: SavedAddress[]; selectedId: string | null; onPick: (a: SavedAddress) => void; onNew: () => void;
}) {
  return (
    <div role="radiogroup" aria-label="آدرس‌های ذخیره‌شده" className="grid gap-3 sm:grid-cols-2">
      {list.map((a) => {
        const on = a.id === selectedId;
        const place = [a.province, a.city].filter(Boolean).join("، ");
        return (
          <button
            key={a.id} type="button" role="radio" aria-checked={on} onClick={() => onPick(a)}
            className={cn("flex min-w-0 flex-col gap-1.5 rounded-xl border-2 p-3.5 text-start transition", on ? "border-gold bg-gold/5" : "border-border hover:border-gold/40")}
          >
            <span className="flex items-center gap-2 font-bold">
              <MapPin className="size-4 shrink-0 text-gold" />
              <span className="truncate">{a.title || place || "آدرس"}</span>
              {a.isDefault && <Pill t="gold">پیش‌فرض</Pill>}
              {on && <span className="ms-auto grid size-5 shrink-0 place-items-center rounded-full bg-gold text-gold-foreground"><Check className="size-3.5" /></span>}
            </span>
            <span className="line-clamp-2 text-sm leading-6 text-muted-foreground">{[place, a.address].filter(Boolean).join("، ")}</span>
            {(a.recipient || a.phone) && (
              <span className="truncate text-xs text-muted-foreground">{[a.recipient, faDigits(a.phone)].filter(Boolean).join(" · ")}</span>
            )}
          </button>
        );
      })}
      <button
        type="button" onClick={onNew}
        className={cn("flex min-h-[88px] items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm font-semibold transition hover:border-gold/50 hover:text-gold", selectedId === null ? "border-gold/60 text-gold" : "text-muted-foreground")}
      >
        <Plus className="size-4" /> آدرس جدید
      </button>
    </div>
  );
}
