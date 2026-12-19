import { notFound } from "next/navigation";
import Link from "next/link";
import { recommendVoice, VOICES } from "@lore/ai";
import { FORMAT_OF_KIND, type Brand } from "@lore/shared";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { StoppedCard } from "@/components/brands/stopped-card";
import type { ReviewChoices } from "@/components/brands/review-card";
import type { VoiceChoice } from "@/components/brands/video-look";
import { WeekReview } from "@/components/brands/week-review";
import { loadBrandFor } from "@/lib/brands/context";
import { loadBriefs, loadJobs, loadQueue, loadStyleChoices, loadWriting, type QueueEntry } from "@/lib/brands/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { listSavedVoices } from "@/lib/voices/saved";

export const metadata = { title: "Approval queue · Lore Studio" };
// "Write it again" runs the model inside the request.
export const maxDuration = 120;

const voiceName = (id: string): string => VOICES.find((v) => v.id === id)?.name ?? "the voice in your settings";

/** The gallery style the brand's videos are made in by default. */
async function brandStyleId(brand: Brand): Promise<string | null> {
  if (!brand.style_version_id) return null;
  const { data } = await createAdminClient().from("style_versions").select("style_id").eq("id", brand.style_version_id).maybeSingle();
  return data?.style_id ?? null;
}

/**
 * The voice each video gets when the founder does not choose one: the brand's own voice if Settings has one, otherwise
 * the recommendation for that kind of video in that style (it changes when the style does).
 */
function fallbackVoices(brand: Brand, entries: readonly QueueEntry[], styles: readonly { id: string; slug: string }[]) {
  if (brand.voice_id) {
    const voice = { id: brand.voice_id, name: voiceName(brand.voice_id) };
    return { label: "Your brand's voice:", byItem: {} as Record<string, Record<string, VoiceChoice>>, fallback: voice };
  }
  const pick = (entry: QueueEntry, slug: string): VoiceChoice => {
    const v = recommendVoice({ format: FORMAT_OF_KIND[entry.item.kind], styleSlug: slug, idea: entry.item.idea }).pick;
    return { id: v.id, name: v.name };
  };
  const byItem = Object.fromEntries(entries.map((e) => [e.item.id, Object.fromEntries(styles.map((s) => [s.id, pick(e, s.slug)]))]));
  const first = VOICES[0]!;
  return { label: "Recommended:", byItem, fallback: { id: first.id, name: first.name } };
}

export default async function QueuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();
  const [briefs, queue, jobs, styles, saved, styleId] = await Promise.all([
    loadBriefs(supabase, brand.id),
    loadQueue(supabase, brand.id),
    loadJobs(supabase, brand.id),
    loadStyleChoices(supabase),
    listSavedVoices(supabase).catch(() => []),
    brandStyleId(brand),
  ]);
  const writing = await loadWriting(supabase, brand.id, jobs.active);
  const avoid = briefs.find((b) => b.status === "approved")?.body.words_to_avoid ?? [];
  const voices = fallbackVoices(brand, queue.review, styles);
  const choices: ReviewChoices = {
    styles,
    brandStyleId: styleId,
    fallbackVoice: voices.fallback,
    fallbackLabel: voices.label,
    savedVoiceIds: saved.map((v) => v.id),
  };

  const total = queue.review.length + queue.stopped.length + writing.length;
  const header = (
    <PageHeader
      title="Approval queue"
      description={
        brand.auto_post
          ? "Flip through this week's videos. For each one, pick a hook, read the script, choose its style and voice, then approve. Approved videos get their voice, picture and sound, then post on their day."
          : "Flip through this week's videos. For each one, pick a hook, read the script, choose its style and voice, then approve. Auto-post is off, so approved videos wait until you turn it on in Settings."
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
        {queue.review.length || writing.length ? (
          <WeekReview
            entries={queue.review}
            writing={writing}
            avoid={avoid}
            timeZone={brand.timezone}
            choices={choices}
            fallbackVoices={voices.byItem}
          />
        ) : null}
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
      </div>
    </>
  );
}
