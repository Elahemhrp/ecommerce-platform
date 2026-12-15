import type { CSSProperties } from "react";
import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * All toasts share one look: a navy pill with a gold hairline, the site font, and a
 * type-colored icon/border (success / error / warning / info).
 */
const Toaster = ({ style, ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      style={{ fontFamily: "var(--font-sans)", "--width": "29.5rem", "--border-radius": "9999px", ...style } as CSSProperties}
      toastOptions={{
        classNames: {
          toast: "font-sans! rounded-full! border! bg-navy! px-5! py-3.5! text-navy-foreground! shadow-gold! gap-3!",
          title: "text-sm! font-bold!",
          description: "text-xs! text-navy-foreground/70!",
          actionButton: "ml-0! mr-auto! h-8! rounded-full! bg-gold! px-3.5! text-xs! font-black! text-gold-foreground!",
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
