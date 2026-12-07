import Link from "next/link";
import type { StyleSummary } from "@lore/shared";
import { LoopingVideo } from "@/components/looping-video";

function StyleCard({ style }: { style: StyleSummary }) {
  return (
    <li>
      <Link href={`/styles/${style.slug}`} className="block">
      <div className="aspect-[9/16] overflow-hidden rounded-lg border-2 border-foreground bg-secondary">
        {style.preview_url ? (
          <LoopingVideo src={style.preview_url} label={`${style.name} style preview`} />
        ) : (
          <div className="flex size-full items-end p-4">
            <span className="size-3 rounded-full bg-brand" aria-hidden />
          </div>
        )}
      </div>
      <p className="mt-3 font-bold leading-tight">{style.name}</p>
      <p className="text-sm text-muted-foreground">by {style.creator}</p>
      </Link>
    </li>
  );
}

export function StyleGallery({ styles }: { styles: StyleSummary[] }) {
  return (
    <section id="styles" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-16">
      <h2 className="text-4xl font-black leading-none tracking-tight sm:text-5xl">
        Pick a look. Keep it.
      </h2>
      <p className="mt-3 max-w-xl text-muted-foreground">
        Every story renders in a style pack, so your whole channel feels like one world.
      </p>

      {styles.length > 0 ? (
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
          {styles.map((s) => (
            <StyleCard key={s.id} style={s} />
          ))}
        </ul>
      ) : (
        <p className="mt-10 rounded-lg border-2 border-dashed border-input p-8 text-muted-foreground">
          Styles are on the way.
        </p>
      )}
    </section>
  );
}
