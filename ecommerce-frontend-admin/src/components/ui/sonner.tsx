import type { CSSProperties } from "react";
import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * Same look as the shop's toasts (user frontend): every message is a navy pill (oval) with a thin
 * border and the site font. The border and icon take the message color: success / error / warning / info.
 * Every toast in the admin panel goes through this one component, so there is nothing to style per page.
 */
const Toaster = ({ style, ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      style={{ fontFamily: "var(--font-sans)", "--width": "29.5rem", "--border-radius": "9999px", ...style } as CSSProperties}
      toastOptions={{
        classNames: {
          toast: "font-sans! rounded-full! border! bg-navy! px-5! py-3.5! text-navy-foreground! shadow-[var(--shadow-gold)]! gap-3!",
          title: "text-sm! font-bold!",
          description: "text-xs! text-navy-foreground/70!",
          actionButton: "ml-0! mr-auto! h-8! rounded-full! bg-primary! px-3.5! text-xs! font-black! text-primary-foreground!",
          cancelButton: "rounded-full! bg-white/10! text-navy-foreground!",
          default: "border-gold/40!",
          success: "border-success/60! [&_[data-icon]]:text-success!",
          error: "border-danger/60! [&_[data-icon]]:text-danger!",
          warning: "border-gold/60! [&_[data-icon]]:text-gold!",
          info: "border-info/60! [&_[data-icon]]:text-info!",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
