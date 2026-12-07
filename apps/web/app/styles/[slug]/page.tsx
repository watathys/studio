import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { STYLE_PREVIEWS_BUCKET } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "@/components/creators/external-link";
import { LoopingVideo } from "@/components/looping-video";
import { safeLinks } from "@/lib/creators/links";
import { getStylePage } from "@/lib/styles";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const style = await getStylePage((await params).slug);
  if (!style) return { title: "Style not found · Lore Studio" };
  return {
    title: `${style.name} · Lore Studio`,
    description: `A story style by ${style.creator_name}. Used in ${style.videos} ${style.videos === 1 ? "video" : "videos"}.`,
  };
}

export default async function StylePublicPage({ params }: Props) {
  const style = await getStylePage((await params).slug);
  if (!style) notFound();

  const supabase = await createClient();
  const stills = style.stills.map((p) => supabase.storage.from(STYLE_PREVIEWS_BUCKET).getPublicUrl(p).data.publicUrl);
  const links = safeLinks(style.creator_links);
  // The view returns a number only when a reviewer has verified the creator's proof; check the flag here too.
  const views = style.views_verified && style.views_claimed != null ? style.views_claimed : null;

  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-8">
      <Link href="/#styles" className="text-lg font-black tracking-tight">
        Lore Studio<span className="text-brand">.</span>
      </Link>

      <div className="mt-10 grid gap-10 md:grid-cols-[18rem_1fr]">
        <div className="aspect-[9/16] overflow-hidden rounded-lg border-2 border-foreground bg-secondary">
          {style.preview_url ? <LoopingVideo src={style.preview_url} label={`${style.name} style preview`} /> : null}
        </div>

        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{style.kind} style</p>
          <h1 className="mt-1 text-5xl font-black leading-none tracking-tight">{style.name}</h1>

          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt className="text-sm text-muted-foreground">Used in</dt>
              <dd className="text-3xl font-black">
                {style.videos.toLocaleString("en-US")} {style.videos === 1 ? "video" : "videos"}
              </dd>
            </div>
            {views != null ? (
              <div>
                <dt className="text-sm text-muted-foreground">Views on videos in this style</dt>
                <dd className="text-3xl font-black">{views.toLocaleString("en-US")}</dd>
                <dd className="text-xs text-muted-foreground">Claimed by the creator, checked by Lore Studio</dd>
              </div>
            ) : null}
          </dl>

          <Button asChild size="lg" className="mt-8">
            <Link href="/login?next=%2Fapp">Make a story in this style</Link>
          </Button>

          <section className="mt-10 rounded-lg border-2 border-border p-5">
            <p className="text-sm text-muted-foreground">Made by</p>
            <p className="text-xl font-black">{style.creator_name}</p>
            {style.creator_handle ? <p className="text-sm text-muted-foreground">@{style.creator_handle}</p> : null}
            {style.creator_bio ? <p className="mt-3 whitespace-pre-wrap">{style.creator_bio}</p> : null}
            {links.length ? (
              <ul className="mt-3 space-y-1 text-sm">
                {links.map((l) => (
                  <li key={l.url}>
                    <ExternalLink href={l.url}>{l.label}</ExternalLink>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </div>
      </div>

      {stills.length ? (
        <section className="mt-14">
          <h2 className="text-2xl font-black">Frames from this style</h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stills.map((url, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <li key={url} className="aspect-[9/16] overflow-hidden rounded-md border-2 border-border bg-secondary">
                <img src={url} alt={`${style.name} sample frame ${i + 1}`} className="size-full object-cover" loading="lazy" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
