import Link from "next/link";
import { Coins, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

export function TopBar({ credits }: { credits: number }) {
  return (
    <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-canvas/90 px-4 backdrop-blur-md md:px-8">
      <Link href="/app" className="font-serif text-lg font-medium tracking-tight text-navy-950 md:hidden">
        Lore<span className="text-accent">.</span>
      </Link>
      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle className="hidden sm:inline-flex" />
        <div
          className="flex items-center gap-2 rounded-card border border-border bg-canvas-card px-3 py-1 text-sm font-medium text-ink"
          title="Credit balance"
        >
          <Coins className="size-4 text-accent" aria-hidden />
          <span>{credits.toLocaleString()}</span>
          <span className="sr-only">credits</span>
          <span className="hidden sm:inline font-medium text-ink-muted">credits</span>
        </div>
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="ghost" size="icon" aria-label="Log out">
            <LogOut />
          </Button>
        </form>
      </div>
    </header>
  );
}
