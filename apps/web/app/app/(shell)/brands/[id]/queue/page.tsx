import { notFound } from "next/navigation";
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

  if (!queue.review.length && !queue.stopped.length) {
    return (
      <p className="rounded-lg border-2 border-dashed border-input p-8 text-muted-foreground">
        Nothing is waiting for you. Use <span className="font-semibold text-foreground">Make this week</span> on the Calendar to write the next videos; they land here for one pass of approval.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      {queue.stopped.length ? (
        <section className="space-y-4">
          <h2 className="text-2xl font-black">Needs you ({queue.stopped.length})</h2>
          {queue.stopped.map((e) => (
            <StoppedCard key={e.item.id} entry={e} timeZone={brand.timezone} autoPost={brand.auto_post} />
          ))}
        </section>
      ) : null}
      {queue.review.length ? (
        <section className="space-y-4">
          <h2 className="text-2xl font-black">To approve ({queue.review.length})</h2>
          <p className="text-sm text-muted-foreground">Approved videos get their voice, picture and sound, then post on their day.{brand.auto_post ? "" : " Auto-post is off, so they wait until you turn it on in Settings."}</p>
          {queue.review.map((e) => (
            <ReviewCard key={`${e.item.id}-${e.item.updated_at}`} entry={e} avoid={avoid} timeZone={brand.timezone} />
          ))}
        </section>
      ) : null}
    </div>
  );
}
