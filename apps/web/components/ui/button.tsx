import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-card font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border-[1.5px] border-navy-950 bg-accent text-white shadow-[4px_4px_0_0_rgb(var(--navy-950-rgb))] transition-[transform,box-shadow,background-color] hover:bg-accent-hover active:translate-x-[3px] active:translate-y-[3px] active:shadow-[1px_1px_0_0_rgb(var(--navy-950-rgb))] dark:border-black dark:shadow-[4px_4px_0_0_#000] dark:active:shadow-[1px_1px_0_0_#000]",
        brand: "bg-accent text-white hover:bg-accent-hover",
        outline: "border-2 border-ink bg-transparent hover:bg-ink hover:text-canvas",
        ghost: "hover:bg-accent-subtle hover:text-accent",
      },
      size: {
        default: "h-11 px-6 text-sm",
        lg: "h-14 px-8 text-base",
        sm: "h-9 px-4 text-sm",
        icon: "size-10",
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
