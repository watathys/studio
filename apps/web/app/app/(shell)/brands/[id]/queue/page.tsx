import { notFound } from "next/navigation";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { ReviewCard } from "@/components/brands/review-card";
import { StoppedCard } from "@/components/brands/stopped-card";
import { loadBrandFor } from "@/lib/brands/context";
import { loadBriefs, loadQueue } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Approval queue · Lore Studio" };
// "Write it again" runs the model inside the request.
export const maxDuration = 120;

export default async function QueuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();
  const [briefs, queue] = await Promise.all([loadBriefs(supabase, brand.id), loadQueue(supabase, brand.id)]);
  const avoid = briefs.find((b) => b.status === "approved")?.body.words_to_avoid ?? [];

  const total = queue.review.length + queue.stopped.length;
  const header = (
    <PageHeader
      title="Approval queue"
      description={
        brand.auto_post
          ? "One pass each: read the script, pick a hook, approve. Approved videos get their voice, picture and sound, then post on their day."
          : "One pass each: read the script, pick a hook, approve. Auto-post is off, so approved videos wait until you turn it on in Settings."
      }
    />
  );

  if (!total) {
    return (
      <>
        {header}
        <EmptyState
          title="Nothing is waiting for you"
          action={
            <Button asChild variant="outline">
              <Link href={`/app/brands/${brand.id}/calendar`}>Open the calendar</Link>
            </Button>
          }
        >
          Each week&rsquo;s videos land here for one pass of approval. To make the next ones now, use Make this week on the calendar.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="space-y-12">
        {queue.stopped.length ? (
          <section aria-labelledby="stopped-heading" className="space-y-4">
            <h2 id="stopped-heading" className="flex items-baseline gap-3 text-[15px] font-semibold text-ink">
              Needs you <span className="text-[13px] font-normal text-ink-muted">{queue.stopped.length} stopped before posting</span>
            </h2>
            {queue.stopped.map((e) => (
              <StoppedCard key={e.item.id} entry={e} timeZone={brand.timezone} autoPost={brand.auto_post} />
            ))}
          </section>
        ) : null}
        {queue.review.length ? (
          <section aria-labelledby="review-heading" className="space-y-4">
            <h2 id="review-heading" className="flex items-baseline gap-3 text-[15px] font-semibold text-ink">
              To approve <span className="text-[13px] font-normal text-ink-muted">{queue.review.length} {queue.review.length === 1 ? "video" : "videos"}</span>
            </h2>
            {queue.review.map((e) => (
              <ReviewCard key={`${e.item.id}-${e.item.updated_at}`} entry={e} avoid={avoid} timeZone={brand.timezone} />
            ))}
          </section>
        ) : null}
      </div>
    </>
  );
}
