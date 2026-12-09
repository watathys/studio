import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Press feedback lives on pointer-down (scale 0.97, 100ms ease-out) so every button answers instantly.
const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-semibold transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] active:duration-100 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-accent text-white shadow-[inset_0_1px_0_0_rgb(255_255_255/0.18),0_1px_2px_0_rgb(var(--navy-950-rgb)/0.12)] hover:bg-accent-hover dark:text-[rgb(8_16_28)]",
        brand:
          "bg-accent text-white shadow-[inset_0_1px_0_0_rgb(255_255_255/0.18),0_1px_2px_0_rgb(var(--navy-950-rgb)/0.12)] hover:bg-accent-hover dark:text-[rgb(8_16_28)]",
        outline:
          "border border-border-strong bg-canvas-card text-ink shadow-subtle hover:border-ink-faint hover:bg-canvas-subtle",
        ghost: "text-ink-secondary hover:bg-canvas-subtle hover:text-ink",
      },
      size: {
        default: "h-11 px-5 text-sm",
        lg: "h-12 px-6 text-[15px]",
        sm: "h-9 px-3.5 text-sm",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button, buttonVariants };
