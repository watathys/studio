"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { BrandBrief } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { approveBrief, saveBrief } from "@/app/app/(shell)/brands/[id]/brief/actions";
import { BriefCard, PRESS } from "./brief-card";
import { HeardCard } from "./heard-card";
import { JobsCard } from "./jobs-card";

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const commas = (text: string) => text.split(",").map((w) => w.trim()).filter(Boolean);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Props = { brandId: string; brandName: string; briefId: string; version: number; initial: BrandBrief; sources: number };

/**
 * "Is this you?": the draft brief, read like a stranger would read it. Each part is plain text with a "Change" link, so
 * a founder who agrees can approve in one click, and one who doesn't fixes just that part. "Approve" saves what is on
 * screen and freezes this version.
 */
export function BriefEditor({ brandId, brandName, briefId, version, initial, sources }: Props) {
  const router = useRouter();
  const [brief, setBrief] = useState<BrandBrief>(initial);
  const [avoid, setAvoid] = useState(initial.words_to_avoid.join(", "));
  const [audienceWords, setAudienceWords] = useState(initial.audience_words.join(", "));
  const [claims, setClaims] = useState(initial.claims_to_avoid.join("\n"));
  const [facts, setFacts] = useState(initial.facts.map((f) => f.fact).join("\n"));
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"clean" | "dirty" | "saved">("clean");
  const [pending, start] = useTransition();

  const touch = () => setStatus("dirty");
  const set = <K extends keyof BrandBrief>(key: K, value: BrandBrief[K]) => {
    touch();
    setBrief((b) => ({ ...b, [key]: value }));
  };
  const setPillar = (i: number, patch: Partial<BrandBrief["pillars"][number]>) =>
    set("pillars", brief.pillars.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  /** What is on screen as a brief. A fact keeps its source if its text was not changed. */
  const current = (): BrandBrief => ({
    ...brief,
    words_to_avoid: commas(avoid),
    audience_words: commas(audienceWords),
    claims_to_avoid: lines(claims),
    facts: lines(facts).map((fact) => ({ fact, source: initial.facts.find((f) => f.fact === fact)?.source ?? null })),
  });

  const run = (kind: "save" | "approve") =>
    start(async () => {
      setError(null);
      const r = kind === "save" ? await saveBrief(brandId, briefId, current()) : await approveBrief(brandId, briefId, current());
      if (!r.ok) return setError(r.error);
      setStatus("saved");
      if (kind === "approve") router.refresh();
    });

  const shown = current();
  const rulesSummary = [
    plural(shown.facts.length, "fact", "facts"),
    plural(shown.claims_to_avoid.length, "claim to avoid", "claims to avoid"),
    plural(shown.words_to_avoid.length, "banned word", "banned words"),
  ].join(" · ");

  return (
    <form onSubmit={(e) => e.preventDefault()} className="mt-8">
      <header className="mb-6 max-w-[60ch]">
        <h2 className="font-serif text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">Is this {brandName}?</h2>
        <p className="mt-3 text-lg text-ink-secondary">
          We read {plural(sources, "page", "pages")} and wrote this. Read it the way a stranger would. If it is right, approve it. If not, change
          just the part that is wrong.
        </p>
      </header>

      <div className="space-y-3">
        <BriefCard
          title="What it is"
          hint="One or two plain sentences."
          missing={!brief.what_it_is.trim()}
          view={<p>{brief.what_it_is}</p>}
          edit={({ first }) => (
            <Textarea id={first} aria-label="What it is" value={brief.what_it_is} onChange={(e) => set("what_it_is", e.target.value)} rows={3} autoFocus />
          )}
        />
        <BriefCard
          title="Who it is for"
          missing={!brief.who_its_for.trim()}
          view={<p>{brief.who_its_for}</p>}
          edit={({ first }) => (
            <Textarea id={first} aria-label="Who it is for" value={brief.who_its_for} onChange={(e) => set("who_its_for", e.target.value)} rows={2} autoFocus />
          )}
        />
        <JobsCard jobs={brief.jobs} onChange={(jobs) => set("jobs", jobs)} />
        <HeardCard quotes={brief.heard} onChange={(heard) => set("heard", heard)} />
        <BriefCard
          title="Words your audience uses"
          hint="Separated by commas. The words your users say about the problem, not the ones you would put on a website."
          view={<p>{commas(audienceWords).join(", ") || <span className="text-ink-secondary">None yet.</span>}</p>}
          edit={({ first }) => (
            <Textarea id={first} aria-label="Words your audience uses" value={audienceWords} onChange={(e) => (touch(), setAudienceWords(e.target.value))} rows={2} autoFocus />
          )}
        />
        <BriefCard
          title="The angle that stops a scroll"
          hint="It must be true. This is what makes a stranger stop and watch."
          missing={!brief.surprising_angle.trim()}
          view={<p>{brief.surprising_angle}</p>}
          edit={({ first }) => (
            <Textarea id={first} aria-label="The angle" value={brief.surprising_angle} onChange={(e) => set("surprising_angle", e.target.value)} rows={3} autoFocus />
          )}
        />
        <BriefCard
          title="What your videos will be about"
          hint="Three topics. Every video belongs to one of them."
          view={
            <ul className="space-y-2">
              {brief.pillars.map((p, i) => (
                <li key={i}>
                  <span className="font-semibold">{p.name}.</span> <span className="text-ink-secondary">{p.description}</span>
                </li>
              ))}
            </ul>
          }
          edit={({ first }) => (
            <div className="space-y-4">
              {brief.pillars.map((p, i) => (
                <div key={i} className="space-y-2">
                  <Label htmlFor={i === 0 ? first : `pillar-${i}`}>Topic {i + 1}</Label>
                  <Input id={i === 0 ? first : `pillar-${i}`} value={p.name} maxLength={40} onChange={(e) => setPillar(i, { name: e.target.value })} autoFocus={i === 0} />
                  <Textarea aria-label={`What topic ${i + 1} covers`} value={p.description} rows={2} onChange={(e) => setPillar(i, { description: e.target.value })} />
                </div>
              ))}
            </div>
          )}
        />
        <BriefCard
          title="How it sounds"
          missing={!brief.tone.trim()}
          view={<p>{brief.tone}</p>}
          edit={({ first }) => <Textarea id={first} aria-label="How it sounds" value={brief.tone} onChange={(e) => set("tone", e.target.value)} rows={2} autoFocus />}
        />
      </div>

      <details className="group mt-6 rounded-2xl border border-dashed border-border-strong px-5 py-4 sm:px-6">
        <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 ${PRESS}`}>
          <span>
            <span className="font-semibold">Rules every video follows</span>
            <span className="block text-sm tabular-nums text-ink-secondary">{rulesSummary}</span>
          </span>
          <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 shrink-0 text-ink-secondary transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-open:rotate-180 motion-reduce:transition-none">
            <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <div className="mt-4 space-y-5">
          <Rule id="facts" label="Facts a video may state" hint="One per line. Product videos use these and nothing else, so add anything true that is missing.">
            <Textarea id="facts" value={facts} onChange={(e) => (touch(), setFacts(e.target.value))} rows={8} />
          </Rule>
          <Rule id="claims" label="Claims we must not make" hint="One per line.">
            <Textarea id="claims" value={claims} onChange={(e) => (touch(), setClaims(e.target.value))} rows={4} />
          </Rule>
          <Rule id="avoid" label="Words to avoid" hint="Separated by commas. A script that uses one is held until it is changed.">
            <Textarea id="avoid" value={avoid} onChange={(e) => (touch(), setAvoid(e.target.value))} rows={2} />
          </Rule>
        </div>
      </details>

      <p className="mt-8 text-sm text-ink-secondary">Nothing is made until you approve. An approved brief never changes; editing it later starts a new version.</p>
      <div className="sticky bottom-0 -mx-1 mt-3 border-t border-border bg-canvas px-1 py-3 sm:py-4">
        {error ? (
          <p role="alert" className="mb-3 text-sm text-risk-caution">
            {error}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
          <Button type="button" variant="default" size="lg" disabled={pending} onClick={() => run("approve")} className={`px-4 ${PRESS}`}>
            {pending ? "Saving…" : "Approve the brief"}
          </Button>
          <Button type="button" variant="outline" size="lg" disabled={pending || status !== "dirty"} onClick={() => run("save")} className={`px-4 ${PRESS}`}>
            Save draft
          </Button>
          <span aria-live="polite" className="col-span-2 text-sm text-ink-secondary">
            {status === "dirty" ? "You have changes that are not saved." : status === "saved" ? "Saved." : `Draft, version ${version}.`}
          </span>
        </div>
      </div>
    </form>
  );
}

function Rule({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-sm text-ink-secondary">{hint}</p> : null}
    </div>
  );
}
