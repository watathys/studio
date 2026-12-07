import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        // text-base (16px) stops iOS Safari zooming on focus.
        "h-12 w-full rounded-md border-2 border-input bg-card px-4 text-base placeholder:text-muted-foreground focus-visible:border-foreground disabled:opacity-50 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
