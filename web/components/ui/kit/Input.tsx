import * as React from "react";

import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="kit-input"
      className={cn(
        "h-11 w-full min-w-0 rounded-field border border-line-strong bg-surface px-3 text-base text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint hover:border-faint/60 focus:border-brand focus:ring-3 focus:ring-brand/15 sm:h-10 sm:text-sm disabled:cursor-not-allowed disabled:bg-sunken disabled:opacity-60 aria-invalid:border-danger aria-invalid:ring-4 aria-invalid:ring-danger/10",
        className
      )}
      {...props}
    />
  );
}
