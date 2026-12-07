import Link from "next/link";
import { notFound } from "next/navigation";
import { IdSchema } from "@lore/shared";
import { CheckList } from "@/components/creators/check-list";
import { DecisionForm } from "@/components/creators/decision-form";
import { ExternalLink } from "@/components/creators/external-link";
import { Card } from "@/components/creators/form-bits";
import { SubmissionBadge } from "@/components/creators/status-badge";
import { LoopingVideo } from "@/components/looping-video";
import { loadPackReview } from "@/lib/creators/admin-data";
import { safeLinks } from "@/lib/creators/links";
import { requireAdminAction, requireAdminPage } from "@/lib/creators/session";
import { reviewPackAction, type PackDecision } from "../../actions";

export const metadata = { title: "Review a pack · Lore Studio Creators" };
export const dynamic = "force-dynamic";

function Frames({ title, urls }: { title: string; urls: string[] }) {
  if (!urls.length) return null;
  return (
    <section className="mt-8">
      <h2 className="text-xl font-black">{title}</h2>
      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {urls.map((u, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <li key={u} className="overflow-hidden rounded-md border-2 border-border bg-secondary">
            <a href={u} target="_blank" rel="noopener noreferrer">
              <img src={u} alt={`${title} ${i + 1}`} className="aspect-[9/16] w-full object-cover" loading="lazy" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function PackReviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const id = IdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const p = await loadPackReview(id.data);
  if (!p) notFound();

  async function decide(decision: string, note: string) {
    "use server";
    await requireAdminAction();
    return reviewPackAction(id.data!, decision as PackDecision, note);
  }

  const failed = p.checks.some((c) => c.status === "failed");
  const catalog = p.pack?.catalog;

  return (
    <>
      <p className="text-sm font-semibold">
        <Link href="/creators/review" className="underline underline-offset-4">
          Review queue
        </Link>
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-4xl font-black leading-none tracking-tight">
          {p.style.name} <span className="text-muted-foreground">v{p.version}</span>
        </h1>
        <SubmissionBadge status={p.status} />
      </div>
      <p className="mt-2 text-muted-foreground">
        {p.style.kind.toUpperCase()} · /styles/{p.style.slug} · {p.style.live ? "already live (this is an update)" : "not live yet"}
      </p>

      <Card className="mt-6">
        <p className="text-lg font-black">
          {p.creator.public_name} <span className="font-semibold text-muted-foreground">@{p.creator.handle}</span>
        </p>
        <p className="mt-2 whitespace-pre-wrap text-sm">{p.creator.pitch}</p>
        <ul className="mt-2 space-y-1 text-sm">
          {p.creator.portfolio_url ? (
            <li>
              Portfolio: <ExternalLink href={p.creator.portfolio_url} />
            </li>
          ) : null}
          {safeLinks(p.creator.links).map((l) => (
            <li key={l.url}>
              {l.label}: <ExternalLink href={l.url} />
            </li>
          ))}
        </ul>
      </Card>

      <section className="mt-8">
        <h2 className="text-xl font-black">Automatic checks</h2>
        <div className="mt-3">
          <CheckList checks={p.checks} />
        </div>
        {p.error ? <p className="mt-3 text-sm font-semibold text-destructive">{p.error}</p> : null}
      </section>

      {p.previewUrl ? (
        <section className="mt-8">
          <h2 className="text-xl font-black">Preview</h2>
          <div className="mt-3 aspect-[9/16] max-w-60 overflow-hidden rounded-lg border-2 border-foreground">
            <LoopingVideo src={p.previewUrl} label="Pack preview" />
          </div>
        </section>
      ) : null}
      <Frames title="Sample frames (look for logos, popping, flicker)" urls={p.stills} />
      <Frames title="Reference frames" urls={p.referenceUrls} />

      {catalog ? (
        <section className="mt-8">
          <h2 className="text-xl font-black">Catalog</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {Object.entries(catalog)
              .map(([name, entries]) => `${entries.length} ${name}`)
              .join(" · ")}
          </p>
          <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {Object.values(catalog)
              .flat()
              .map((e) => (
                <li key={e.id}>
                  <span className="font-mono font-semibold">{e.id}</span> <span className="text-muted-foreground">{e.description}</span>
                </li>
              ))}
          </ul>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold">Style guide the planner will read</summary>
            <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-secondary p-4 text-sm">{p.pack?.guideMd}</pre>
          </details>
        </section>
      ) : null}

      {p.status === "in_review" ? (
        <section className="mt-10 rounded-lg border-2 border-foreground p-5">
          <h2 className="text-xl font-black">Decision</h2>
          {failed ? <p className="mt-1 text-sm text-destructive">A check failed. Approving anyway is your call.</p> : null}
          <div className="mt-3">
            <DecisionForm
              decide={decide}
              decisions={[
                { value: "approve", label: p.style.live ? "Approve and update" : "Approve and go live", variant: "default" },
                { value: "changes", label: "Ask for changes", needsNote: true },
                { value: "reject", label: "Reject", needsNote: true },
              ]}
            />
          </div>
        </section>
      ) : p.review_note ? (
        <p className="mt-8 rounded-md bg-secondary p-3 text-sm">
          <span className="font-bold">Note: </span>
          {p.review_note}
        </p>
      ) : null}
    </>
  );
}
