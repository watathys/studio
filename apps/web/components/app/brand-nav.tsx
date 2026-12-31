"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Check,
  ChevronsUpDown,
  CirclePlay,
  Clapperboard,
  FileText,
  LayoutGrid,
  Lightbulb,
  LogOut,
  Plus,
  Settings2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { Waiting } from "@/lib/brands/data";
import { cn } from "@/lib/utils";

export type BrandSummary = { id: string; name: string; source: string; waiting: Waiting };

type Section = {
  path: string;
  label: string;
  icon: LucideIcon;
  mobile: boolean;
  /** Which videos waiting for the founder are counted next to it. */
  waiting?: keyof Waiting;
  /** A page opened from this one, without a place of its own in the menu. */
  inside?: string;
};

/** One brand's sections, in the order a video goes through them. */
const SECTIONS: Section[] = [
  { path: "", label: "Overview", icon: LayoutGrid, mobile: true },
  { path: "/brief", label: "Brand Brief", icon: FileText, mobile: false },
  { path: "/ideas", label: "Video ideas", icon: Lightbulb, mobile: true },
  { path: "/generate", label: "Video generation", icon: Clapperboard, mobile: true, waiting: "scripts" },
  { path: "/review", label: "Review", icon: CirclePlay, mobile: true, waiting: "review" },
  { path: "/calendar", label: "Calendar", icon: CalendarDays, mobile: true, waiting: "calendar" },
  { path: "/reports", label: "Reports", icon: BarChart3, mobile: false },
  { path: "/settings", label: "Settings", icon: Settings2, mobile: false, inside: "/assets" },
];

const MOBILE_LABEL: Record<string, string> = { "": "Home", "/ideas": "Ideas", "/generate": "Generate" };

/** The brand in the URL, else the first one, so the nav always has somewhere to point. */
function useCurrentBrand(brands: BrandSummary[]) {
  const pathname = usePathname();
  const match = pathname.match(/^\/app\/brands\/([0-9a-f-]{36})/);
  const current = brands.find((b) => b.id === match?.[1]) ?? brands[0] ?? null;
  return { pathname, current };
}

function isActive(pathname: string, href: string, exact: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function Switcher({ brands, current }: { brands: BrandSummary[]; current: BrandSummary }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${current.name}, switch business`}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 rounded-xl border border-border bg-canvas-card p-2.5 text-left shadow-subtle transition-[border-color,transform] duration-150 hover:border-border-strong active:scale-[0.98]"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-[15px] font-semibold text-white" aria-hidden>
          {current.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{current.name}</span>
          <span className="block truncate font-mono text-[11px] text-ink-muted">{current.source}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-ink-faint" aria-hidden />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-30 origin-top rounded-xl border border-border bg-canvas-card p-1.5 shadow-elevated motion-safe:animate-[menu-in_160ms_cubic-bezier(0.23,1,0.32,1)]"
        >
          {brands.map((b) => (
            <Link
              key={b.id}
              role="menuitem"
              href={`/app/brands/${b.id}`}
              className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm text-ink hover:bg-canvas-subtle"
            >
              <span className="min-w-0 flex-1 truncate">{b.name}</span>
              {b.id === current.id ? <Check className="size-4 text-accent" aria-label="Current" /> : null}
            </Link>
          ))}
          <div className="my-1 h-px bg-border-subtle" />
          <Link role="menuitem" href="/app/brands" className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm text-ink-secondary hover:bg-canvas-subtle">
            All businesses
          </Link>
          <Link role="menuitem" href="/app/brands/new" className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm text-ink-secondary hover:bg-canvas-subtle">
            <Plus className="size-4" aria-hidden />
            Add a business
          </Link>
        </div>
      ) : null}
    </div>
  );
}

/** Desktop side rail: which business, its sections, then the account. */
export function BrandRail({ brands, email }: { brands: BrandSummary[]; email: string | null }) {
  const { pathname, current } = useCurrentBrand(brands);

  return (
    <div className="flex h-full flex-col">
      <Link href="/app" className="mb-6 px-2 font-serif text-[22px] tracking-[-0.02em] text-navy-950">
        Lore Studio
      </Link>

      {current ? (
        <>
          <Switcher brands={brands} current={current} />
          <nav aria-label="Business" className="mt-5 flex flex-col gap-0.5">
            {SECTIONS.map(({ path, label, icon: Icon, waiting, inside }) => {
              const href = `/app/brands/${current.id}${path}`;
              const active = isActive(pathname, href, path === "") || (inside !== undefined && isActive(pathname, `/app/brands/${current.id}${inside}`, false));
              const badge = waiting ? current.waiting[waiting] : 0;
              return (
                <Link
                  key={path}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex min-h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium transition-colors [&_svg]:size-[18px]",
                    active ? "bg-canvas-card text-navy-950 shadow-subtle ring-1 ring-border" : "text-ink-secondary hover:bg-canvas-card/60 hover:text-ink",
                  )}
                >
                  <Icon className={active ? "text-accent" : "text-ink-faint group-hover:text-ink-muted"} aria-hidden />
                  <span className="flex-1">{label}</span>
                  {badge ? (
                    <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-[11px] font-semibold leading-5 text-white">
                      {badge}
                      <span className="sr-only"> waiting</span>
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </>
      ) : (
        <Link
          href="/app/brands/new"
          className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-border-strong px-3 text-sm font-medium text-ink-secondary hover:border-accent hover:text-accent"
        >
          <Plus className="size-4" aria-hidden />
          Connect your business
        </Link>
      )}

      <div className="mt-auto space-y-0.5 border-t border-border-subtle pt-4">
        <Link
          href="/app/settings"
          aria-current={pathname === "/app/settings" ? "page" : undefined}
          className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-[13px] text-ink-secondary hover:bg-canvas-card/60 hover:text-ink"
        >
          <UserRound className="size-[18px] text-ink-faint" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{email ?? "Account"}</span>
        </Link>
        <form action="/auth/signout" method="post">
          <button type="submit" className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-[13px] text-ink-secondary hover:bg-canvas-card/60 hover:text-ink">
            <LogOut className="size-[18px] text-ink-faint" aria-hidden />
            Log out
          </button>
        </form>
      </div>
    </div>
  );
}

/** Phone tab bar: the steps a video goes through. The brief and the reports are one tap from Home; the settings are in the top bar. */
export function BrandTabBar({ brands }: { brands: BrandSummary[] }) {
  const { pathname, current } = useCurrentBrand(brands);
  if (!current) return null;
  return (
    <nav aria-label="Business" className="grid grid-cols-5">
      {SECTIONS.filter((s) => s.mobile).map(({ path, label, icon: Icon, waiting }) => {
        const href = `/app/brands/${current.id}${path}`;
        const active = isActive(pathname, href, path === "");
        const badge = waiting ? current.waiting[waiting] : 0;
        return (
          <Link
            key={path}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("relative flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium [&_svg]:size-5", active ? "text-navy-950 [&_svg]:text-accent" : "text-ink-muted")}
          >
            <Icon aria-hidden />
            {MOBILE_LABEL[path] ?? label}
            {badge ? <span className="absolute right-[calc(50%-16px)] top-2 size-2 rounded-full bg-accent" aria-label={`${badge} waiting`} /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phone top bar: the settings of the business you are in. */
export function MobileBrandSettings({ brands }: { brands: BrandSummary[] }) {
  const { current } = useCurrentBrand(brands);
  if (!current) return null;
  return (
    <Link href={`/app/brands/${current.id}/settings`} aria-label="Settings" className="grid size-11 place-items-center rounded-lg text-ink-secondary hover:text-ink">
      <Settings2 className="size-5" />
    </Link>
  );
}

/** Phone top bar: which business you are in. */
export function MobileBrandTitle({ brands }: { brands: BrandSummary[] }) {
  const { current } = useCurrentBrand(brands);
  return (
    <Link href={current ? `/app/brands/${current.id}` : "/app"} className="min-w-0 truncate font-serif text-lg tracking-[-0.02em] text-navy-950">
      {current?.name ?? "Lore Studio"}
    </Link>
  );
}
