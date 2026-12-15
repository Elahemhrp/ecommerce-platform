import { useState } from "react";
import { ChevronDown, RotateCcw, Search, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/admin/fields";
import { cn } from "@/lib/utils";
import { META_DESCRIPTION_MAX, META_TITLE_MAX, autoMetaDescription, autoMetaTitle, resolveSeo } from "@/lib/admin/seo";

/**
 * Beginner-friendly SEO block. The admin doesn't have to write anything: while the fields are empty the
 * text is generated automatically from the title/description (shown as the placeholder and in the Google preview).
 */
export function SeoFields({
  title,
  description,
  metaTitle,
  metaDescription,
  onChange,
  collapsible = false,
  className,
}: {
  title: string;
  description: string;
  metaTitle: string;
  metaDescription: string;
  onChange: (patch: { metaTitle?: string; metaDescription?: string }) => void;
  collapsible?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(!collapsible);
  const autoT = autoMetaTitle(title);
  const autoD = autoMetaDescription(title, description);
  const eff = resolveSeo({ title, description, metaTitle, metaDescription });
  const custom = !!(metaTitle.trim() || metaDescription.trim());

  return (
    <div className={cn("rounded-xl border bg-muted/40 text-right", className)}>
      <button
        type="button"
        onClick={() => collapsible && setOpen((o) => !o)}
        className={cn("flex w-full items-center justify-between gap-3 p-4 text-right", collapsible ? "cursor-pointer" : "cursor-default")}
        aria-expanded={open}
      >
        <span className="flex min-w-0 items-start gap-2.5">
          <Search className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              نمایش در گوگل (سئو)
              <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", custom ? "bg-info-soft text-info-strong" : "bg-success-soft text-success-strong")}>
                {custom ? "سفارشی" : "خودکار"}
              </span>
            </span>
            <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
              نیازی به نوشتن نیست؛ اگر خالی بگذارید، از روی عنوان و توضیحات به‌صورت خودکار ساخته می‌شود.
            </span>
          </span>
        </span>
        {collapsible && <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />}
      </button>

      {open && (
        <div className="space-y-4 border-t p-4">
          {/* Live preview — what people will see in Google results */}
          <div className="rounded-lg border bg-card p-3 text-right">
            <p className="mb-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Sparkles className="h-3 w-3" /> پیش‌نمایش نتیجه در گوگل
            </p>
            <p className="line-clamp-1 text-sm font-bold text-info-strong">{eff.metaTitle || "عنوان صفحه اینجا نمایش داده می‌شود"}</p>
            <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{eff.metaDescription || "توضیح کوتاه صفحه اینجا نمایش داده می‌شود."}</p>
          </div>

          <Field label="عنوان در گوگل" counter={{ value: metaTitle.length, max: META_TITLE_MAX }} hint="اختیاری — عنوانی کوتاه و گویا که مشتری در نتایج جستجو می‌بیند.">
            <Input value={metaTitle} placeholder={autoT || "به‌صورت خودکار از عنوان ساخته می‌شود"} onChange={(e) => onChange({ metaTitle: e.target.value })} />
          </Field>
          <Field label="توضیح کوتاه در گوگل" counter={{ value: metaDescription.length, max: META_DESCRIPTION_MAX }} hint="اختیاری — یکی دو جمله درباره‌ی این صفحه.">
            <Textarea value={metaDescription} rows={2} placeholder={autoD || "به‌صورت خودکار از توضیحات ساخته می‌شود"} onChange={(e) => onChange({ metaDescription: e.target.value })} />
          </Field>

          {custom && (
            <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => onChange({ metaTitle: "", metaDescription: "" })}>
              <RotateCcw className="h-3.5 w-3.5" /> بازگشت به حالت خودکار
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
