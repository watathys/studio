import { Suspense } from "react";
import Link from "next/link";
import type { BrandItem } from "@lore/shared";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { GeneratingList } from "@/components/brands/review/generating-list";
import { ReviewVideo } from "@/components/brands/review/review-video";
import { Button } from "@/components/ui/button";
import { brandPage } from "@/lib/brands/context";
import { loadReviewLists, loadReviewVideo } from "@/lib/brands/review";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Review · Lore Studio" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ side?: string; video?: string }> };

/** Videos to watch and correct. The other side shows the ones still being made. */
export default async function ReviewPage({ params, searchParams }: Props) {
  const [{ supabase, brandId, brand: loading }, query] = await Promise.all([brandPage(params), searchParams]);
  const [brand, { toReview, making }] = await Promise.all([loading, loadReviewLists(supabase, brandId)]);
  const base = `/app/brands/${brand.id}`;
  const isGenerating = query.side === "generating";
  const stopped = making.filter((m) => m.item.status === "failed").length;

  return (
    <>
      <PageHeader title="Review" description="Watch each video, circle what you don’t like, and make the final when it is right." />
      <nav aria-label="Review" className="mb-8 flex gap-6 border-b border-border">
        <Side href={`${base}/review`} label="Review" count={toReview.length} selected={!isGenerating} />
        <Side href={`${base}/review?side=generating`} label="Generating" count={making.length} selected={isGenerating} note={stopped ? `${stopped} stopped` : undefined} />
      </nav>
      {isGenerating ? <Generating base={base} making={making} /> : (
        <Suspense key={query.video ?? "first"} fallback={<VideoOnItsWay />}>
          <ToReview base={base} videos={toReview} wanted={query.video} isMaking={making.length > 0} />
        </Suspense>
      )}
    </>
  );
}

/** The shape of a video while its links are made. */
function VideoOnItsWay() {
  return (
    <div role="status" className="motion-safe:animate-pulse">
      <span className="sr-only">Loading the video</span>
      <div aria-hidden className="aspect-[9/16] w-full max-w-xs rounded-2xl bg-border-subtle" />
    </div>
  );
}

type SideProps = { href: string; label: string; count: number; selected: boolean; note?: string | undefined };

function Side({ href, label, count, selected, note }: SideProps) {
  return (
    <Link
      href={href}
      aria-current={selected ? "page" : undefined}
      className={cn("-mb-px flex min-h-11 items-center gap-2 border-b-2 text-[15px] transition-colors duration-150", selected ? "border-accent font-semibold text-ink" : "border-transparent text-ink-secondary hover:text-ink")}
    >
      {label}
      <span className="font-normal tabular-nums text-ink-muted">{count}</span>
      {note ? <span className="text-[13px] font-medium text-risk-caution">{note}</span> : null}
    </Link>
  );
}

type GeneratingProps = { base: string; making: Awaited<ReturnType<typeof loadReviewLists>>["making"] };

function Generating({ base, making }: GeneratingProps) {
  if (making.length) return <GeneratingList entries={making} />;
  return (
    <EmptyState
      title="Nothing is being made right now"
      action={
        <Button asChild variant="outline">
          <Link href={`${base}/generate`}>Open Video generation</Link>
        </Button>
      }
    >
      Generate a video from its script and you can follow it here.
    </EmptyState>
  );
}

async function ToReview({ base, videos, wanted, isMaking }: { base: string; videos: BrandItem[]; wanted: string | undefined; isMaking: boolean }) {
  const item = videos.find((v) => v.id === wanted) ?? videos[0];
  if (!item) {
    return (
      <EmptyState
        title="No videos to review"
        action={
          <Button asChild variant="outline">
            <Link href={isMaking ? `${base}/review?side=generating` : `${base}/generate`}>{isMaking ? "See what is being made" : "Open Video generation"}</Link>
          </Button>
        }
      >
        {isMaking ? "A video shows up here as soon as it is made." : "Generate a video from its script, and it shows up here to watch and correct."}
      </EmptyState>
    );
  }
  const video = await loadReviewVideo(await createClient(), item);

  return (
    <div className="space-y-8">
      {videos.length > 1 ? (
        <nav aria-label="Videos to review" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
          {videos.map((v) => (
            <Link
              key={v.id}
              href={`${base}/review?video=${v.id}`}
              scroll={false}
              aria-current={v.id === item.id ? "true" : undefined}
              className={cn(
                "flex min-h-11 w-60 shrink-0 items-center rounded-xl px-3 py-2 text-sm font-medium leading-snug ring-1 transition-colors duration-150",
                v.id === item.id ? "bg-canvas-card text-navy-950 shadow-subtle ring-border-strong" : "text-ink-secondary ring-border hover:bg-canvas-card/60",
              )}
            >
              <span className="line-clamp-2">{v.title}</span>
            </Link>
          ))}
        </nav>
      ) : null}
      {video ? (
        <ReviewVideo key={video.renderId} video={video} />
      ) : (
        <EmptyState title="This video could not be loaded">Its file is not available right now. Reload the page in a minute.</EmptyState>
      )}
    </div>
  );
}
