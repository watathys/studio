import type { ScriptBasis } from "@lore/shared";
import { ExternalLink } from "@/components/creators/external-link";
import { FindingsSheet } from "./findings-sheet";
import { siteOf } from "./site-name";

/** The research, kept closed: most people only want the script, but every claim has to be checkable. */
export function ScriptBasisDetails({ basis }: { basis: ScriptBasis }) {
  // The sheet already holds these. Scripts from before there was a sheet only have the separate lists.
  const { quotes, lessons, patterns } = basis.sheet.length > 0 ? { quotes: [], lessons: [], patterns: [] } : basis;
  return (
    <details className="border-t border-border-subtle pt-1">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-accent">What this is based on</summary>
      <div className="mt-3 space-y-6 text-[15px] leading-relaxed text-ink">
        {basis.why ? (
          <section>
            <h5 className="text-sm font-semibold text-ink">The question it answers</h5>
            <p className="mt-1">{basis.question}</p>
            <p className="mt-1 text-sm text-ink-secondary">{basis.why}</p>
          </section>
        ) : null}
        {basis.sheet.length > 0 ? <FindingsSheet rows={basis.sheet} /> : null}
        {basis.proof.length > 0 ? (
          <Part title="Proof for each fact">
            {basis.proof.map((p) => (
              <li key={`${p.item}-${p.url}`}>
                {p.item}: <q>{p.quote}</q> <ExternalLink href={p.url}>{siteOf(p.url)}</ExternalLink>
              </li>
            ))}
          </Part>
        ) : null}
        {quotes.length > 0 ? (
          <Part title="What people say" note="Reddit does not let us open its pages, so click those links to check the words yourself.">
            {quotes.map((q) => (
              <li key={`${q.url}-${q.quote}`}>
                {q.quote ? <q>{q.quote}</q> : "Something a person posted:"} <ExternalLink href={q.url}>{siteOf(q.url)}</ExternalLink>
              </li>
            ))}
          </Part>
        ) : null}
        {lessons.length > 0 ? (
          <Part title="What earlier videos taught the team">
            {lessons.map((l) => (
              <li key={l.do}>
                {l.do} <span className="text-ink-secondary">{l.because}</span>
              </li>
            ))}
          </Part>
        ) : null}
        {patterns.length > 0 ? (
          <Part title="Openings that work in popular videos" note="The team learns the way a popular video opens, never its words.">
            {patterns.map((p) => (
              <li key={p.pattern}>
                {p.pattern} <span className="text-ink-secondary">{p.why}</span> <ExternalLink href={p.url}>See one</ExternalLink>
              </li>
            ))}
          </Part>
        ) : null}
        {basis.sources.length > 0 ? (
          <Part title="Sources the team looked at">
            {basis.sources.map((s) => (
              <li key={s.url}>
                <ExternalLink href={s.url}>{s.title || siteOf(s.url)}</ExternalLink>
                {s.problem ? <span className="text-ink-secondary"> Not used: {s.problem}</span> : null}
              </li>
            ))}
          </Part>
        ) : null}
      </div>
    </details>
  );
}

const Part = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (
  <section>
    <h5 className="text-sm font-semibold text-ink">{title}</h5>
    {note ? <p className="mt-1 text-sm text-ink-secondary">{note}</p> : null}
    <ul className="mt-2 max-w-[70ch] space-y-2">{children}</ul>
  </section>
);
