import Link from "next/link";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
      <Link href="/" className="text-xl font-black tracking-tight">
        Lore Studio<span className="text-brand">.</span>
      </Link>
      <nav className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">Log in</Link>
        </Button>
        <Button asChild size="sm">
          <a href="#waitlist">Join waitlist</a>
        </Button>
      </nav>
    </header>
  );
}
