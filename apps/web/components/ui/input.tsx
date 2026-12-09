import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        // text-base (16px) stops iOS Safari zooming on focus.
        "h-12 w-full rounded-[10px] border border-border-strong bg-canvas-card shadow-subtle transition-[border-color,box-shadow] duration-150 px-4 text-base placeholder:text-muted-foreground focus-visible:border-accent focus-visible:ring-[3px] focus-visible:ring-accent/20 focus-visible:outline-none disabled:opacity-50 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
