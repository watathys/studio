import Link from "next/link";
import { AppNav } from "@/components/app/app-nav";
import { TopBar } from "@/components/app/top-bar";
import { PageTransition } from "@/components/page-transition";
import { getCreditBalance } from "@/lib/credits";
import { createClient } from "@/lib/supabase/server";

/** The home screens (projects, brands, styles, settings): side rail on desktop, tab bar on mobile. */
export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const credits = user ? await getCreditBalance(supabase, user.id) : 0;

  return (
    <div className="min-h-dvh bg-canvas md:pl-64">
      {/* Left rail (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-border bg-canvas-sidebar p-5 md:flex">
        <Link
          href="/app"
          className="mb-8 px-2 font-serif text-xl font-medium tracking-tight text-navy-950"
        >
          Lore Studio<span className="text-accent">.</span>
        </Link>
        <AppNav variant="rail" />
      </aside>

      <TopBar credits={credits} />

      {/* pb leaves room for the mobile tab bar */}
      <main className="px-4 pb-28 pt-8 md:px-8 md:pb-12">
        <PageTransition>{children}</PageTransition>
      </main>

      {/* Tab bar (mobile) */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-canvas-sidebar pb-[env(safe-area-inset-bottom)] md:hidden">
        <AppNav variant="tabs" />
      </div>
    </div>
  );
}
