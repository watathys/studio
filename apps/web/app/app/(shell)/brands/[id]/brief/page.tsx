import { notFound } from "next/navigation";
import { BriefEditor } from "@/components/brands/brief-editor";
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
  const reading = jobs.active.some((j) => j.kind === "brief");

  if (draft) {
    const { data } = await supabase.from("brand_briefs").select("sources").eq("id", draft.id).maybeSingle();
    const sources = Array.isArray(data?.sources) ? data.sources.length : 0;
    return (
      <div className="space-y-8">
        {approved ? (
          <p className="rounded-lg border-2 border-input bg-card px-4 py-3 text-sm">
            Version {approved.version} is still the one in use. This draft takes over when you approve it.
          </p>
        ) : null}
        <BriefEditor key={draft.id} brandId={brand.id} briefId={draft.id} version={draft.version} initial={draft.body} sources={sources} />
      </div>
    );
  }

  if (approved) {
    const b = approved.body;
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="rounded-full bg-brand px-4 py-1 text-sm font-bold text-brand-foreground">Approved · version {approved.version}</p>
          <div className="flex gap-2">
            <RunButton action={editApprovedBrief.bind(null, brand.id)} variant="outline" size="sm">
              Edit
            </RunButton>
            <RunButton action={writeBriefAgain.bind(null, brand.id)} variant="ghost" size="sm" confirm="Read the source again and write a new draft? Your approved brief stays in use until you approve the new one.">
              Read the source again
            </RunButton>
          </div>
        </div>
        <Read label="What it is">{b.what_it_is}</Read>
        <Read label="Who it is for">{b.who_its_for}</Read>
        <Read label="The surprising angle">{b.surprising_angle}</Read>
        <Read label="Pillars">
          <ol className="list-decimal space-y-1 pl-5">
            {b.pillars.map((p) => (
              <li key={p.name}>
                <span className="font-semibold">{p.name}.</span> {p.description}
              </li>
            ))}
          </ol>
        </Read>
        <Read label="Tone">{b.tone}</Read>
        <Read label="Words to avoid">{b.words_to_avoid.join(", ") || "None"}</Read>
        <Read label="Claims we must not make">
          <List items={b.claims_to_avoid} />
        </Read>
        <Read label="Facts a video may state">
          <List items={b.facts.map((f) => f.fact)} />
        </Read>
      </div>
    );
  }

  return (
    <div className="rounded-lg border-2 border-dashed border-input p-8 text-muted-foreground">
      {reading ? (
        <p>Reading {brand.source_kind === "github" ? "the repository" : "the site"}. The brief appears here in a minute or two.</p>
      ) : (
        <div className="space-y-4">
          <p>There is no brief yet.</p>
          <RunButton action={writeBriefAgain.bind(null, brand.id)} variant="brand">
            Read {brand.source_kind === "github" ? "the repository" : "the site"} and write it
          </RunButton>
        </div>
      )}
    </div>
  );
}

function Read({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-sm font-semibold text-muted-foreground">{label}</h2>
      <div className="mt-1">{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  if (!items.length) return <p>None</p>;
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}
