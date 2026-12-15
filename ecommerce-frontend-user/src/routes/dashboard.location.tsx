import { createFileRoute } from "@tanstack/react-router";
import { MapPin, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AddressCard, AddressDialog, PageTitle } from "@/components/shop/account";
import { Empty, Panel } from "@/components/shop/bits";
import { useAddressBook } from "@/lib/account";
import { defaultAddress, removeAddress, setDefaultAddress, upsertAddress, type SavedAddress } from "@/lib/address-book";
import { toastErr, useAuth } from "@/lib/hooks";

export const Route = createFileRoute("/dashboard/location")({ component: Location });

/**
 * Address book: any number of saved addresses (each with its own map position).
 * The default one is also saved on the account, so it is what checkout starts with.
 */
function Location() {
  const { user } = useAuth();
  const book = useAddressBook(user);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SavedAddress | null>(null);
  const [busy, setBusy] = useState(false);

  const openNew = () => { setEditing(null); setOpen(true); };
  const openEdit = (a: SavedAddress) => { setEditing(a); setOpen(true); };

  /** Save the list; when the default address changed, copy it to the account location as well. */
  const commit = async (next: SavedAddress[], _syncDefault: boolean, message: string) => {
    // The server stores the list and copies the default address to the account location itself.
    try {
      await book.save(next);
      toast.success(message);
    } catch (e) { toastErr(e); }
  };

  const onSave = async (a: SavedAddress) => {
    setBusy(true);
    const addr = book.list.length === 0 ? { ...a, isDefault: true } : a;
    const next = upsertAddress(book.list, addr);
    await commit(next, defaultAddress(next)?.id === addr.id, "آدرس ذخیره شد");
    setBusy(false);
    setOpen(false);
  };

  const onDefault = (id: string) => {
    const next = setDefaultAddress(book.list, id);
    void commit(next, true, "آدرس پیش‌فرض تغییر کرد");
  };

  const onDelete = (a: SavedAddress) => {
    if (!window.confirm("این آدرس حذف شود؟")) return;
    const next = removeAddress(book.list, a.id);
    void commit(next, a.isDefault, "آدرس حذف شد");
  };

  // The last address stays: the account always keeps one location on the server.
  const canDelete = book.list.length > 1;

  return (
    <div dir="rtl" className="text-right">
      <PageTitle title="آدرس و نقشه" />
      <Panel
        title="آدرس‌های من"
        action={<Button variant="gold" size="sm" className="min-h-[40px] rounded-xl" onClick={openNew}><Plus /> افزودن آدرس جدید</Button>}
      >
        <p className="mb-4 text-xs leading-6 text-muted-foreground">
          چند آدرس ذخیره کنید؛ هنگام خرید با یک کلیک روی هر آدرس، فرم ارسال خودکار پر می‌شود. آدرس پیش‌فرض در ابتدای خرید انتخاب شده است.
        </p>
        {book.list.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {book.list.map((a) => (
              <AddressCard
                key={a.id} a={a} onEdit={() => openEdit(a)}
                {...(canDelete ? { onDelete: () => onDelete(a) } : {})}
                onDefault={() => onDefault(a.id)}
              />
            ))}
          </div>
        ) : (
          <Empty icon={<MapPin />} title="هنوز آدرسی ثبت نشده است">
            <Button variant="gold" className="min-h-[44px] rounded-xl" onClick={openNew}><Plus /> افزودن آدرس</Button>
          </Empty>
        )}
      </Panel>
      <AddressDialog open={open} onOpenChange={setOpen} initial={editing} onSave={onSave} busy={busy} />
    </div>
  );
}
