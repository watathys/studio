import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { EmptyState, PageHeader, Panel } from "@/components/app/page-header";
import { BriefEditor } from "@/components/brands/brief-editor";
import { ReadingNote } from "@/components/brands/reading-note";
import { ReadingSteps } from "@/components/brands/reading-steps";
import { RunButton } from "@/components/brands/run-button";
import { loadBrandFor } from "@/lib/brands/context";
import { loadBriefs, loadJobs } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";
import { editApprovedBrief, writeBriefAgain } from "./actions";

export const metadata = { title: "Brand Brief · Lore Studio" };

export default async function BriefPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();
  const [briefs, jobs] = await Promise.all([loadBriefs(supabase, brand.id), loadJobs(supabase, brand.id)]);

  const draft = briefs[0]?.status === "draft" ? briefs[0] : null;
  const approved = briefs.find((b) => b.status === "approved") ?? null;
  const reading = jobs.active.find((j) => j.kind === "brief") ?? null;

  if (draft) {
    const { data } = await supabase.from("brand_briefs").select("sources, reading_note").eq("id", draft.id).maybeSingle();
    const sources = Array.isArray(data?.sources) ? data.sources.length : 0;
    return (
      <div className="space-y-8">
        <ReadingNote value={data?.reading_note} />
        {approved ? (
          <p className="rounded-2xl border border-accent-border bg-accent-subtle px-4 py-3 text-sm text-ink">
            Version {approved.version} is still the one in use. This draft takes over when you approve it.
          </p>
        ) : null}
        <BriefEditor key={draft.id} brandId={brand.id} brandName={brand.name} briefId={draft.id} version={draft.version} initial={draft.body} sources={sources} />
      </div>
    );
  }

  if (approved) {
    const b = approved.body;
    const { data: note } = await supabase.from("brand_briefs").select("reading_note").eq("id", approved.id).maybeSingle();
    return (
      <>
        <PageHeader
          title="Brand Brief"
          description={
            <span className="inline-flex items-center gap-1.5">
              <BadgeCheck className="size-4 text-risk-safe" aria-hidden />
              Approved, version {approved.version}. Every idea and script follows it.
            </span>
          }
          actions={
            <>
              <RunButton action={writeBriefAgain.bind(null, brand.id)} variant="ghost" confirm="Read the source again and write a new draft? Your approved brief stays in use until you approve the new one.">
                Read the source again
              </RunButton>
              <RunButton action={editApprovedBrief.bind(null, brand.id)} variant="outline">
                Edit the brief
              </RunButton>
            </>
          }
        />
        <div className="space-y-6">
          <ReadingNote value={note?.reading_note} />
          <p className="max-w-[40ch] font-serif text-[clamp(1.5rem,2.6vw,2rem)] leading-[1.2] tracking-[-0.015em] text-navy-950">{b.what_it_is}</p>

          <div className="grid gap-4 md:grid-cols-2">
            <Panel>
              <Label>Who it is for</Label>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">{b.who_its_for}</p>
            </Panel>
            <Panel>
              <Label>The surprising angle</Label>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">{b.surprising_angle}</p>
            </Panel>
          </div>

          <section aria-labelledby="pillars-heading">
            <h2 id="pillars-heading" className="mb-3 text-[15px] font-semibold text-ink">
              Topics your videos rotate through
            </h2>
            <ol className="grid gap-4 md:grid-cols-3">
              {b.pillars.map((p, i) => (
                <li key={p.name} className="rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle">
                  <span className="font-serif text-3xl leading-none text-accent">{i + 1}</span>
                  <p className="mt-3 font-semibold text-ink">{p.name}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-secondary">{p.description}</p>
                </li>
              ))}
            </ol>
          </section>

          <Panel>
            <Label>Tone</Label>
            <p className="mt-2 max-w-[70ch] text-[15px] leading-relaxed text-ink">{b.tone}</p>
          </Panel>

          <Panel>
            <h2 className="text-[15px] font-semibold text-ink">Rules every video follows</h2>
            <div className="mt-4 grid gap-6 md:grid-cols-3">
              <div>
                <Label>Words to avoid</Label>
                {b.words_to_avoid.length ? (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {b.words_to_avoid.map((w) => (
                      <li key={w} className="rounded-full bg-canvas-subtle px-2.5 py-0.5 text-[13px] text-ink-secondary line-through decoration-risk-caution/60 ring-1 ring-inset ring-border">
                        {w}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-ink-secondary">None</p>
                )}
              </div>
              <div>
                <Label>Claims we must not make</Label>
                <List items={b.claims_to_avoid} />
              </div>
              <div>
                <Label>Facts a video may state</Label>
                <List items={b.facts.map((f) => f.fact)} />
              </div>
            </div>
          </Panel>
        </div>
      </>
    );
  }

  if (reading) {
    const source = brand.source_kind === "github" ? (brand.github_repo ?? "your repository") : hostOf(brand.source_url);
    return (
      <>
        <PageHeader title="Brand Brief" description="Claude reads what your business does and writes its tone, topics and audience. You approve it before anything is made." />
        <ReadingSteps kind={brand.source_kind} source={source} startedAt={reading.created_at} />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Brand Brief" description="Claude reads what your business does and writes its tone, topics and audience. You approve it before anything is made." />
      <EmptyState
        title="There is no brief yet"
        action={<RunButton action={writeBriefAgain.bind(null, brand.id)}>Read {brand.source_kind === "github" ? "the repo" : "the site"} and write it</RunButton>}
      >
        It takes a minute or two. Lore only reads; it never changes anything in your {brand.source_kind === "github" ? "repository" : "site"}.
      </EmptyState>
    </>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "your site";
  }
}

function Label({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[13px] font-medium text-ink-muted">{children}</h3>;
}

function List({ items }: { items: string[] }) {
  if (!items.length) return <p className="mt-2 text-sm text-ink-secondary">None</p>;
  return (
    <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink">
      {items.map((i) => (
        <li key={i} className="flex gap-2">
          <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-faint" aria-hidden />
          {i}
        </li>
      ))}
    </ul>
  );
}
