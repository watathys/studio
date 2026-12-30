import type { FindingRow, HeadWriterDecision } from "@lore/shared";
import { ExternalLink } from "@/components/creators/external-link";
import { siteOf } from "./site-name";

const KIND: Record<FindingRow["kind"], string> = { fact: "Fact", quote: "Somebody said", angle: "Possible angle", opening: "Opening that works", lesson: "From earlier videos" };

const VERDICT: Record<HeadWriterDecision["verdict"], string> = {
  accept: "The head writer kept your idea.",
  change: "The head writer changed the angle.",
  reject: "The head writer replaced the idea.",
};

/** What the head writer made of the idea. Next to the script, because the video can be about something else than its title says. */
export function HeadWriterNote({ decision }: { decision: HeadWriterDecision }) {
  return (
    <div className="max-w-[70ch] text-[15px] leading-relaxed text-ink">
      <p>
        <span className="font-semibold">{VERDICT[decision.verdict]}</span> {decision.why}
      </p>
      {decision.verdict === "accept" ? null : <p className="mt-1 text-ink-secondary">The video is now about this: {decision.angle}</p>}
    </div>
  );
}

/** Everything the research team found, split into what the script uses and what was thrown out, each with the reason. */
export function FindingsSheet({ rows }: { rows: readonly FindingRow[] }) {
  const used = rows.filter((r) => r.used);
  const thrownOut = rows.filter((r) => !r.used);
  return (
    <>
      <Rows title={`Used in the script (${used.length})`} rows={used} />
      <Rows title={`Thrown out (${thrownOut.length})`} rows={thrownOut} />
    </>
  );
}

function Rows({ title, rows }: { title: string; rows: readonly FindingRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section>
      <h5 className="text-sm font-semibold text-ink">{title}</h5>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="text-[13px] text-ink-muted">
            <tr>
              <th scope="col" className="w-32 py-2 pr-4 font-medium">Kind</th>
              <th scope="col" className="py-2 pr-4 font-medium">What the team found</th>
              <th scope="col" className="w-2/5 py-2 font-medium">Why</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${i}-${r.url}`} className="border-t border-border-subtle align-top">
                <td className="py-2.5 pr-4 text-ink-secondary">{KIND[r.kind]}</td>
                <td className="py-2.5 pr-4 text-ink">
                  {r.text || "Something a person posted."}
                  {r.url ? (
                    <span className="mt-1 block">
                      <ExternalLink href={r.url}>{siteOf(r.url)}</ExternalLink>
                    </span>
                  ) : null}
                </td>
                <td className="py-2.5 text-ink-secondary">{r.why || (r.used ? "" : "No reason given.")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
