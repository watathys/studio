import Image from "next/image";
import Link from "next/link";
import type { StyleSummary } from "@lore/shared";
import { StyleClip } from "@/components/landing/style-clip";

/** Six of the styles a customer can pick. The stills are our own renders, so the section never depends on the database. */
const SHOWN_STYLES = [
  { slug: "rubber-hose", name: "Rubber hose", note: "Old cartoons" },
  { slug: "paper-pop-up", name: "Paper pop-up", note: "A tiny 3D world" },
  { slug: "stick-figure", name: "Stick figure", note: "Simple and quick" },
  { slug: "folk-art", name: "Folk art", note: "Painted flowers" },
  { slug: "light-painting", name: "Light painting", note: "Glowing lines" },
  { slug: "paper-cutout", name: "Paper cutout", note: "Torn paper" },
];

const frame =
  "relative aspect-[9/16] overflow-hidden rounded-2xl bg-canvas-card shadow-[0_0_0_1px_rgb(var(--navy-950-rgb)/0.06)]";
const media = "transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.025]";

function StyleCard({ style, live }: { style: (typeof SHOWN_STYLES)[number]; live?: StyleSummary }) {
  const still = `/landing/styles/${style.slug}.jpg`;
  const body = (
    <>
      <div className={frame}>
        {live?.preview_url ? (
          <StyleClip src={live.preview_url} poster={still} label={`${style.name} style preview`} className={media} />
        ) : (
          <Image src={still} alt={`A frame drawn in the ${style.name} style`} fill sizes="(min-width: 1024px) 350px, 45vw" className={`object-cover ${media}`} />
        )}
      </div>
      <p className="mt-4 font-medium text-ink">{style.name}</p>
      <p className="text-sm text-ink-muted">{style.note}</p>
    </>
  );
  return live ? (
    <Link href={`/styles/${style.slug}`} className="block rounded-2xl">
      {body}
    </Link>
  ) : (
    body
  );
}

export function StyleGallery({ styles }: { styles: StyleSummary[] }) {
  const live = new Map(styles.map((s) => [s.slug, s]));

  return (
    <section id="styles" aria-labelledby="styles-heading" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-5 py-24 lg:py-32">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-end lg:gap-16">
          <h2 id="styles-heading" className="type-display text-[clamp(2.25rem,4.4vw,3.5rem)] text-navy-950">
            Every story gets its own look.
          </h2>
          <p className="max-w-md text-lg leading-relaxed text-ink-secondary">
            Pick a style for each video, or stick with one so people start to recognize you. Here are six of them.
          </p>
        </div>
        <ul className="mt-14 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6">
          {SHOWN_STYLES.map((s) => (
            <li key={s.slug} className="group">
              <StyleCard style={s} live={live.get(s.slug)} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
