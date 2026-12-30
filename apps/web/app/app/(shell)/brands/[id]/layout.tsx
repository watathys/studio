import { BrandLive } from "@/components/brands/brand-live";
import { JobBanner } from "@/components/brands/job-banner";
import { brandPage } from "@/lib/brands/context";
import { loadJobs } from "@/lib/brands/data";
import { writeBriefAgain } from "./brief/actions";
import { writeWaiting } from "./generate/actions";
import { getIdeasAgain } from "./ideas/actions";

/** Around every page of one business: live refresh while jobs run, and what is running or went wrong. Navigation is in the shell. */
export default async function BrandLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { supabase, brandId, brand: loading } = await brandPage(params);
  const [brand, jobs] = await Promise.all([loading, loadJobs(supabase, brandId)]);

  return (
    <div className="max-w-5xl">
      <BrandLive brandId={brand.id} />
      <JobBanner
        brandId={brand.id}
        active={jobs.active}
        lastFailed={jobs.lastFailed}
        retry={{ brief: writeBriefAgain.bind(null, brand.id), calendar: getIdeasAgain.bind(null, brand.id), week: writeWaiting.bind(null, brand.id) }}
      />
      {children}
    </div>
  );
}
