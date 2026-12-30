import Link from "next/link";
import { LogOut, UserRound } from "lucide-react";
import { MobileBrandSettings, MobileBrandTitle, type BrandSummary } from "@/components/app/brand-nav";

/** Phones only: which business you are in, its settings, your account, and log out. Desktop has all of this in the side rail. */
export function TopBar({ brands }: { brands: BrandSummary[] }) {
  return (
    <header className="material-bar sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-border-subtle px-4 md:hidden">
      <MobileBrandTitle brands={brands} />
      <div className="flex items-center">
        <MobileBrandSettings brands={brands} />
        <Link href="/app/settings" aria-label="Account" className="grid size-11 place-items-center rounded-lg text-ink-secondary hover:text-ink">
          <UserRound className="size-5" />
        </Link>
        <form action="/auth/signout" method="post">
          <button type="submit" aria-label="Log out" className="grid size-11 place-items-center rounded-lg text-ink-secondary hover:text-ink">
            <LogOut className="size-5" />
          </button>
        </form>
      </div>
    </header>
  );
}
