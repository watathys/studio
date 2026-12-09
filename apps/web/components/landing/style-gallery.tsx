import Image from "next/image";
import Link from "next/link";
import type { StyleSummary } from "@lore/shared";
import { LoopingVideo } from "@/components/looping-video";

/** Frames from our own renderer, so the section always shows real output even before styles have preview clips. */
const HOUSE_STYLES = [
  { slug: "lantern-pro", name: "Lantern Pro", note: "3D city at night", still: "/landing/lantern-pro.jpg" },
  { slug: "ink-mill", name: "Ink Mill", note: "Flat 2D characters", still: "/landing/ink-mill.jpg" },
];

const frame =
  "relative aspect-[9/16] overflow-hidden rounded-2xl bg-canvas-card shadow-[0_0_0_1px_rgb(var(--navy-950-rgb)/0.06)]";
const media = "transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.025]";

function Caption({ name, note }: { name: string; note: string }) {
  return (
    <div className="mt-4 flex items-baseline justify-between gap-3">
      <p className="font-medium text-ink">{name}</p>
      <p className="text-sm text-ink-muted">{note}</p>
    </div>
  );
}

export function StyleGallery({ styles }: { styles: StyleSummary[] }) {
  // Only the first-party house styles show here; a live row adds its preview clip and a link to its page.
  const live = new Map(styles.map((s) => [s.slug, s]));

  return (
    <section id="styles" aria-labelledby="styles-heading" className="scroll-mt-20">
      <div className="mx-auto grid max-w-6xl gap-14 px-5 py-24 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:py-32">
        <div>
          <h2 id="styles-heading" className="type-display text-[clamp(2.25rem,4.4vw,3.5rem)] text-navy-950">
            One look for your whole channel.
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-secondary">
            Pick a house style once. Every video after that uses the same world, characters and type, so a
            viewer knows it’s you before the first caption.
          </p>
        </div>

        <ul className="grid grid-cols-2 gap-4 sm:gap-6">
          {HOUSE_STYLES.map((s) => {
            const row = live.get(s.slug);
            const body = (
              <>
                <div className={frame}>
                  {row?.preview_url ? (
                    <LoopingVideo src={row.preview_url} label={`${s.name} style preview`} className={media} />
                  ) : (
                    <Image src={s.still} alt={`A frame rendered in the ${s.name} style`} fill sizes="(min-width: 1024px) 320px, 45vw" className={`object-cover ${media}`} />
                  )}
                </div>
                <Caption name={s.name} note={s.note} />
              </>
            );
            return (
              <li key={s.slug} className="group">
                {row ? (
                  <Link href={`/styles/${s.slug}`} className="block rounded-2xl">
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
