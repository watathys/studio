"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { path: "brief", label: "Brief" },
  { path: "calendar", label: "Calendar" },
  { path: "queue", label: "Approval queue" },
  { path: "reports", label: "Reports" },
  { path: "settings", label: "Settings" },
] as const;

export function BrandTabs({ brandId }: { brandId: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Brand" className="mb-6 mt-5 flex gap-1 overflow-x-auto border-b-2 border-input">
      {TABS.map((t) => {
        const href = `/app/brands/${brandId}/${t.path}`;
        const active = pathname === href;
        return (
          <Link
            key={t.path}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("-mb-0.5 whitespace-nowrap border-b-4 px-4 py-2 text-sm font-semibold", active ? "border-brand text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
