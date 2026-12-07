import Link from "next/link";
import { Card } from "@/components/creators/form-bits";
import { DecisionForm } from "@/components/creators/decision-form";
import { ExternalLink } from "@/components/creators/external-link";
import { loadQueue } from "@/lib/creators/admin-data";
import { requireAdminAction, requireAdminPage } from "@/lib/creators/session";
import { safeLinks } from "@/lib/creators/links";
import { reviewApplicationAction, reviewProofAction, type ApplicationDecision, type ProofDecision } from "./actions";

export const metadata = { title: "Review · Lore Studio Creators" };
export const dynamic = "force-dynamic";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" });

export default async function ReviewPage() {
  await requireAdminPage();
  const q = await loadQueue();

  return (
    <>
      <h1 className="text-4xl font-black leading-none tracking-tight">Review queue</h1>

      <section className="mt-10">
        <h2 className="text-2xl font-black">Packs ({q.packs.length})</h2>
        {q.packs.length ? (
          <ul className="mt-4 space-y-3">
            {q.packs.map((p) => (
              <li key={p.id}>
                <Link href={`/creators/review/packs/${p.id}`} className="block">
                  <Card className="transition-colors hover:bg-secondary">
                    <p className="text-lg font-black">
                      {p.styleName} <span className="font-semibold text-muted-foreground">v{p.version}</span>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      by {p.creatorName} · uploaded {when(p.created_at)} ·{" "}
                      {p.failedChecks ? `${p.failedChecks} failed` : p.warnChecks ? `${p.warnChecks} with warnings` : "all checks passed"}
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-muted-foreground">Nothing waiting.</p>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-black">Applications ({q.applications.length})</h2>
        {q.applications.length ? (
          <ul className="mt-4 space-y-4">
            {q.applications.map((a) => {
              async function decide(decision: string, note: string) {
                "use server";
                await requireAdminAction();
                return reviewApplicationAction(a.profile_id, decision as ApplicationDecision, note);
              }
              return (
                <li key={a.profile_id}>
                  <Card>
                    <p className="text-lg font-black">
                      {a.public_name} <span className="font-semibold text-muted-foreground">@{a.handle}</span>
                    </p>
                    <p className="text-sm text-muted-foreground">Applied {when(a.created_at)}</p>
                    <p className="mt-3 whitespace-pre-wrap">{a.pitch}</p>
                    <ul className="mt-3 space-y-1 text-sm">
                      {a.portfolio_url ? (
                        <li>
                          Portfolio: <ExternalLink href={a.portfolio_url} />
                        </li>
                      ) : null}
                      {safeLinks(a.links).map((l) => (
                        <li key={l.url}>
                          {l.label}: <ExternalLink href={l.url} />
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4">
                      <DecisionForm
                        decide={decide}
                        decisions={[
                          { value: "approve", label: "Approve", variant: "default" },
                          { value: "reject", label: "Reject", needsNote: true },
                        ]}
                      />
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-muted-foreground">Nothing waiting.</p>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-black">Views claims ({q.proofs.length})</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Verifying a claim puts the number on the style page. Check it against the proof first.
        </p>
        {q.proofs.length ? (
          <ul className="mt-4 space-y-4">
            {q.proofs.map((p) => {
              async function decide(decision: string, note: string) {
                "use server";
                await requireAdminAction();
                return reviewProofAction(p.id, decision as ProofDecision, note);
              }
              return (
                <li key={p.id}>
                  <Card>
                    <p className="text-lg font-black">
                      {p.claimed_views.toLocaleString("en-US")} views{" "}
                      <span className="font-semibold text-muted-foreground">
                        on {p.styleName} by {p.creatorName}
                      </span>
                    </p>
                    <p className="text-sm text-muted-foreground">Sent {when(p.created_at)}</p>
                    {p.note ? <p className="mt-2 whitespace-pre-wrap">{p.note}</p> : null}
                    {p.evidence_url ? (
                      <p className="mt-2 text-sm">
                        Link: <ExternalLink href={p.evidence_url} />
                      </p>
                    ) : null}
                    {p.screenshotUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.screenshotUrl} alt="Creator's analytics screenshot" className="mt-3 max-h-96 rounded-md border-2 border-border" />
                    ) : null}
                    <div className="mt-4">
                      <DecisionForm
                        noteLabel="Note (required to reject)"
                        decide={decide}
                        decisions={[
                          { value: "verify", label: `Verify ${p.claimed_views.toLocaleString("en-US")} views`, variant: "default" },
                          { value: "reject", label: "Reject", needsNote: true },
                        ]}
                      />
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-muted-foreground">Nothing waiting.</p>
        )}
      </section>
    </>
  );
}
