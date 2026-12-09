import { notFound } from "next/navigation";
import { BrandLive } from "@/components/brands/brand-live";
import { JobBanner } from "@/components/brands/job-banner";
import { loadBrandFor } from "@/lib/brands/context";
import { loadJobs } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";
import { writeBriefAgain } from "./brief/actions";
import { makeThisWeek, planCalendar } from "./calendar/actions";

/** Around every page of one business: live refresh while jobs run, and what is running or went wrong. Navigation is in the shell. */
export default async function BrandLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();
  const jobs = await loadJobs(supabase, brand.id);

  return (
    <div className="max-w-5xl">
      <BrandLive brandId={brand.id} />
      <JobBanner
        active={jobs.active}
        lastFailed={jobs.lastFailed}
        retry={{ brief: writeBriefAgain.bind(null, brand.id), calendar: planCalendar.bind(null, brand.id), week: makeThisWeek.bind(null, brand.id) }}
      />
      {children}
    </div>
  );
}
