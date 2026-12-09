import Link from "next/link";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#styles", label: "Styles" },
];

export function SiteHeader() {
  return (
    <header className="material-bar sticky top-0 z-30 border-b border-border-subtle">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="font-serif text-[22px] tracking-[-0.02em] text-navy-950">
          Lore Studio
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="hidden h-11 items-center rounded-[10px] px-3.5 text-sm font-medium text-ink-secondary transition-colors hover:text-ink md:inline-flex"
            >
              {l.label}
            </a>
          ))}
          <Button asChild variant="ghost" size="sm" className="h-11">
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild size="sm" className="ml-1 h-11">
            <a href="#start">Make a video</a>
          </Button>
        </nav>
      </div>
    </header>
  );
}
