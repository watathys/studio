import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandLive } from "@/components/brands/brand-live";
import { JobBanner } from "@/components/brands/job-banner";
import { BrandTabs } from "@/components/brands/brand-tabs";
import { loadBrandFor } from "@/lib/brands/context";
import { loadJobs } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";
import { writeBriefAgain } from "./brief/actions";
import { makeThisWeek, planCalendar } from "./calendar/actions";

export default async function BrandLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();
  const jobs = await loadJobs(supabase, brand.id);

  return (
    <div className="max-w-4xl">
      <BrandLive brandId={brand.id} />
      <Link href="/app/brands" className="text-sm font-semibold text-muted-foreground hover:text-foreground">
        ← All brands
      </Link>
      <h1 className="mt-2 text-4xl font-black leading-none tracking-tight">{brand.name}</h1>
      <BrandTabs brandId={brand.id} />
      <JobBanner
        active={jobs.active}
        lastFailed={jobs.lastFailed}
        retry={{ brief: writeBriefAgain.bind(null, brand.id), calendar: planCalendar.bind(null, brand.id), week: makeThisWeek.bind(null, brand.id) }}
      />
      {children}
    </div>
  );
}
