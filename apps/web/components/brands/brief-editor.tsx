"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { BrandBrief } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { approveBrief, saveBrief } from "@/app/app/(shell)/brands/[id]/brief/actions";

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

type Props = { brandId: string; briefId: string; version: number; initial: BrandBrief; sources: number };

/** The draft brief as a form. "Approve" saves what is on screen and freezes this version. */
export function BriefEditor({ brandId, briefId, version, initial, sources }: Props) {
  const router = useRouter();
  const [brief, setBrief] = useState<BrandBrief>(initial);
  const [avoid, setAvoid] = useState(initial.words_to_avoid.join(", "));
  const [claims, setClaims] = useState(initial.claims_to_avoid.join("\n"));
  const [facts, setFacts] = useState(initial.facts.map((f) => f.fact).join("\n"));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const set = <K extends keyof BrandBrief>(key: K, value: BrandBrief[K]) => {
    setSaved(false);
    setBrief((b) => ({ ...b, [key]: value }));
  };

  /** What is on screen as a brief. A fact keeps its source if its text was not changed. */
  const current = (): BrandBrief => ({
    ...brief,
    words_to_avoid: avoid.split(",").map((w) => w.trim()).filter(Boolean),
    claims_to_avoid: lines(claims),
    facts: lines(facts).map((fact) => ({ fact, source: initial.facts.find((f) => f.fact === fact)?.source ?? null })),
  });

  const run = (kind: "save" | "approve") =>
    start(async () => {
      setError(null);
      const r = kind === "save" ? await saveBrief(brandId, briefId, current()) : await approveBrief(brandId, briefId, current());
      if (!r.ok) return setError(r.error);
      setSaved(true);
      if (kind === "approve") router.refresh();
    });

  return (
    <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Version {version}, written from {sources} {sources === 1 ? "page" : "pages"}. Change anything that is wrong. Nothing is made until you approve it, and an approved version never changes: editing starts a new one.
      </p>

      <Field id="what" label="What it is" hint="One or two plain sentences.">
        <Textarea id="what" value={brief.what_it_is} onChange={(e) => set("what_it_is", e.target.value)} rows={3} />
      </Field>
      <Field id="who" label="Who it is for">
        <Textarea id="who" value={brief.who_its_for} onChange={(e) => set("who_its_for", e.target.value)} rows={2} />
      </Field>
      <Field id="angle" label="The one surprising angle" hint="Must be true. This is what makes a stranger stop scrolling.">
        <Textarea id="angle" value={brief.surprising_angle} onChange={(e) => set("surprising_angle", e.target.value)} rows={3} />
      </Field>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold">Three content pillars</legend>
        {brief.pillars.map((p, i) => (
          <div key={i} className="space-y-2 rounded-lg border-2 border-input p-4">
            <Label htmlFor={`pillar-${i}`}>Pillar {i + 1}</Label>
            <Input
              id={`pillar-${i}`}
              value={p.name}
              maxLength={40}
              onChange={(e) => set("pillars", brief.pillars.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
            />
            <Textarea
              aria-label={`What pillar ${i + 1} is about`}
              value={p.description}
              rows={2}
              onChange={(e) => set("pillars", brief.pillars.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
            />
          </div>
        ))}
      </fieldset>

      <Field id="tone" label="Tone">
        <Textarea id="tone" value={brief.tone} onChange={(e) => set("tone", e.target.value)} rows={2} />
      </Field>
      <Field id="avoid" label="Words to avoid" hint="Separated by commas. A script that uses one is blocked until it is changed.">
        <Textarea id="avoid" value={avoid} onChange={(e) => (setSaved(false), setAvoid(e.target.value))} rows={2} />
      </Field>
      <Field id="claims" label="Claims we must not make" hint="One per line.">
        <Textarea id="claims" value={claims} onChange={(e) => (setSaved(false), setClaims(e.target.value))} rows={4} />
      </Field>
      <Field id="facts" label="Facts a video may state" hint="One per line. Product videos use these and nothing else, so add what is true and missing.">
        <Textarea id="facts" value={facts} onChange={(e) => (setSaved(false), setFacts(e.target.value))} rows={8} />
      </Field>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" disabled={pending} onClick={() => run("save")}>
          Save draft
        </Button>
        <Button type="button" variant="brand" disabled={pending} onClick={() => run("approve")}>
          Approve this brief
        </Button>
        {saved ? <span className="text-sm text-muted-foreground">Saved.</span> : null}
      </div>
    </form>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
