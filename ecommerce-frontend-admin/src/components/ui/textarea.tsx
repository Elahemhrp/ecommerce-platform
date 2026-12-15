import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A textarea's scrollbar (and resize handle) sit on the side its `direction` starts from, so a plain RTL textarea
 * would show them on the left. The element is therefore LTR (scrollbar on the right) with `unicode-bidi: plaintext`,
 * which still lays out every paragraph by its own language (Persian paragraphs stay RTL, punctuation included),
 * and the text is kept right-aligned. Pass dir="ltr" for English-only fields (e.g. JSON).
 */
const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, dir, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "[direction:ltr] [unicode-bidi:plaintext] flex min-h-[88px] w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-right text-base leading-7 shadow-xs transition-[color,box-shadow,border-color] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70 md:text-sm",
          className,
        )}
        ref={ref}
        dir={dir}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
