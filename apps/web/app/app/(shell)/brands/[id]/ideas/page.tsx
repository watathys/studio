import Link from "next/link";
import { IDEAS_PER_BATCH, VideoResultsSchema } from "@lore/shared";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { IdeaList } from "@/components/brands/idea-list";
import { NewIdeas } from "@/components/brands/new-ideas";
import { ResultsFileForm } from "@/components/brands/results-file-form";
import { Button } from "@/components/ui/button";
import { brandPage } from "@/lib/brands/context";
import { loadBriefs, loadItems, loadJobs } from "@/lib/brands/data";
import { getIdeas, saveResults } from "./actions";

export const metadata = { title: "Video ideas · Lore Studio" };

/** Where every video starts: ideas to say yes or no to. */
export default async function IdeasPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, brandId, brand: loading } = await brandPage(params);
  const [brand, briefs, all, jobs] = await Promise.all([loading, loadBriefs(supabase, brandId), loadItems(supabase, brandId), loadJobs(supabase, brandId)]);
  const brief = briefs.find((b) => b.status === "approved");
  const base = `/app/brands/${brand.id}`;

  if (!brief) {
    return (
      <>
        <PageHeader title="Video ideas" description="Approve the ideas you like and they move to Video generation." />
        <EmptyState
          title="Your ideas come from the Brand Brief"
          action={
            <Button asChild>
              <Link href={`${base}/brief`}>Review your brief</Link>
            </Button>
          }
        >
          Approve it first. Every idea is built on its topics, its tone and the people you make this for.
        </EmptyState>
      </>
    );
  }

  const ideas = all.filter((i) => i.status === "idea");
  const saved = all.filter((i) => i.status === "saved");
  const isWriting = jobs.active.some((j) => j.kind === "calendar");
  const lastFile = VideoResultsSchema.safeParse(brand.past_results).data;
  // Once the brand has posts of its own, the team learns from those.
  const hasPosts = all.some((i) => i.post_id !== null);

  return (
    <>
      <NewIdeas save={getIdeas.bind(null, brand.id)} isWriting={isWriting} hasIdeas={ideas.length > 0} />

      <IdeaList
        brandId={brand.id}
        ideas={[...ideas, ...saved]}
        empty={
          isWriting ? (
            <IdeasOnTheirWay />
          ) : all.length ? (
            <p className="text-[15px] text-ink-secondary">You have been through every idea. New ones never repeat one you have seen, also not the ones you rejected.</p>
          ) : null
        }
      />

      {hasPosts ? null : (
        <div className="mt-10">
          <ResultsFileForm save={saveResults.bind(null, brand.id)} last={lastFile ? { channel: lastFile.channel, count: lastFile.videos.length } : null} />
        </div>
      )}
    </>
  );
}


/** The shape of the ideas while the first ones are written. */
function IdeasOnTheirWay() {
  return (
    <div aria-hidden className="grid gap-4 lg:grid-cols-2">
      {Array.from({ length: IDEAS_PER_BATCH }, (_, i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-border bg-canvas-card p-6 shadow-subtle motion-safe:animate-pulse">
          <div className="h-3 w-1/3 rounded bg-border-subtle" />
          <div className="h-6 w-4/5 rounded bg-border-subtle" />
          <div className="h-3 w-full rounded bg-border-subtle" />
          <div className="h-3 w-11/12 rounded bg-border-subtle" />
          <div className="h-11 w-52 rounded-[10px] bg-border-subtle" />
        </div>
      ))}
    </div>
  );
}
