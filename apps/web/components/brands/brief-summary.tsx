import type { BrandBrief, BriefPart } from "@lore/shared";
import { RefreshPart, type Refresher } from "./refresh-part";

type Props = {
  brief: Pick<BrandBrief, "what_it_is" | "who_its_for" | "pillars" | "show_off">;
  /** On a draft every part can be written again. */
  refresher?: Refresher;
};

export const PART_TITLES = {
  what_it_is: "What you do",
  who_its_for: "Who the videos are for",
  show_off: "Why people would use it",
  pillars: "Angles we could try",
} as const satisfies Partial<Record<BriefPart, string>>;

/** The whole brief as a client needs it: do we get what you do, who it is for, why they want it, and what could we make? */
export function BriefSummary({ brief, refresher }: Props) {
  return (
    <div className="divide-y divide-border border-y border-border">
      <Part part="what_it_is" refresher={refresher}>
        <p className="max-w-[46ch] font-serif text-2xl leading-snug tracking-[-0.01em] text-navy-950">{brief.what_it_is}</p>
      </Part>
      <Part part="who_its_for" refresher={refresher}>
        <p className="max-w-[60ch] text-lg leading-relaxed text-ink">{brief.who_its_for}</p>
      </Part>
      {brief.show_off.length || refresher ? (
        <Part part="show_off" refresher={refresher}>
          {brief.show_off.length ? (
            <ul className="max-w-[60ch] list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink marker:text-ink-faint">
              {brief.show_off.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          ) : (
            <p className="text-[15px] text-ink-secondary">Nothing here yet. Press the arrows and we’ll write it.</p>
          )}
        </Part>
      ) : null}
      <Part part="pillars" refresher={refresher}>
        <ul className="space-y-5">
          {brief.pillars.map((p) => (
            <li key={p.name} className="max-w-[60ch]">
              <p className="text-lg font-semibold text-ink">{p.name}</p>
              <p className="text-[15px] leading-relaxed text-ink-secondary">
                {p.example ? (
                  <>
                    <span className="font-semibold">Possible video idea:</span> {p.example}
                  </>
                ) : (
                  p.description
                )}
              </p>
            </li>
          ))}
        </ul>
      </Part>
    </div>
  );
}

function Part({ part, refresher, children }: { part: keyof typeof PART_TITLES; refresher?: Refresher; children: React.ReactNode }) {
  const title = PART_TITLES[part];
  const isWorking = refresher?.working === part;
  return (
    <section aria-busy={isWorking} className="grid gap-x-8 gap-y-2 py-6 sm:grid-cols-[11rem_1fr]">
      <div className="flex items-center gap-1 sm:flex-col sm:items-start sm:gap-0">
        <h3 className="pt-1 text-sm font-semibold text-ink-secondary">{title}</h3>
        {refresher ? (
          <div className="sm:-ml-3.5">
            <RefreshPart part={part} title={title} refresher={refresher} />
          </div>
        ) : null}
      </div>
      <div className={`transition-opacity motion-reduce:transition-none ${isWorking ? "opacity-50" : ""}`}>{children}</div>
    </section>
  );
}
