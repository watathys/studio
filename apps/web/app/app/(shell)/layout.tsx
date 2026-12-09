import { BrandRail, BrandTabBar, type BrandSummary } from "@/components/app/brand-nav";
import { sourceLabel } from "@/components/brands/format";
import { TopBar } from "@/components/app/top-bar";
import { PageTransition } from "@/components/page-transition";
import { listBrands } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";

/** The app around one business: business switcher and its sections on the left (desktop) or as tabs (phone). */
export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const rows = user ? await listBrands(supabase) : [];
  const brands: BrandSummary[] = rows.map(({ brand, inReview, needsYou }) => ({
    id: brand.id,
    name: brand.name,
    source: sourceLabel(brand),
    waiting: inReview + needsYou,
  }));

  return (
    <div className="min-h-dvh bg-canvas md:pl-[264px]">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[264px] border-r border-border-subtle bg-canvas-sidebar px-4 py-5 md:block">
        <BrandRail brands={brands} email={user?.email ?? null} />
      </aside>

      <TopBar brands={brands} />

      {/* pb leaves room for the phone tab bar */}
      <main className="px-4 pb-28 pt-6 md:px-10 md:pb-16 md:pt-10">
        <PageTransition>{children}</PageTransition>
      </main>

      <div className="material-bar fixed inset-x-0 bottom-0 z-20 border-t border-border-subtle pb-[env(safe-area-inset-bottom)] md:hidden">
        <BrandTabBar brands={brands} />
      </div>
    </div>
  );
}
