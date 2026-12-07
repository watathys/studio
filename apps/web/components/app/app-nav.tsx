"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";

/** "rail" = vertical list for desktop, "tabs" = bottom bar for mobile. */
export function AppNav({ variant }: { variant: "rail" | "tabs" }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className={cn(variant === "rail" ? "flex flex-col gap-1" : "grid grid-cols-5")}
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center font-medium transition-colors [&_svg]:size-5",
              variant === "rail"
                ? "gap-3 rounded-card px-4 py-2.5"
                : "flex-col gap-1 py-2 text-xs",
              active
                ? variant === "rail"
                  ? "bg-canvas-card text-navy-950 border border-border shadow-subtle"
                  : "text-navy-950 [&_svg]:text-accent"
                : "text-ink-muted hover:text-navy-900",
            )}
          >
            <Icon />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
