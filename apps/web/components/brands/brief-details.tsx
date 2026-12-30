"use client";

import { useState } from "react";
import { MAX_SHOW_OFF, type BrandBrief, type BriefPart } from "@lore/shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BriefCard } from "./brief-card";
import { PART_TITLES } from "./brief-summary";
import { HeardCard } from "./heard-card";
import { JobsCard } from "./jobs-card";
import { RefreshPart, type Refresher } from "./refresh-part";

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const commas = (text: string) => text.split(",").map((w) => w.trim()).filter(Boolean);
const None = () => <span className="text-ink-secondary">None yet.</span>;

type Props = { brief: BrandBrief; onChange: (patch: Partial<BrandBrief>) => void; refresher: Refresher };

/** Every part of the brief, each as plain text with a "Change" link, for somebody who wants to fix one thing by hand. */
export function BriefDetails({ brief, onChange, refresher }: Props) {
  const again = (part: BriefPart, title: string) => <RefreshPart part={part} title={title} refresher={refresher} />;
  // A fact keeps the page it came from for as long as its text is the same.
  const [initialFacts] = useState(brief.facts);
  const sourceOf = (fact: string) => initialFacts.find((f) => f.fact === fact)?.source ?? null;
  const setPillar = (i: number, patch: Partial<BrandBrief["pillars"][number]>) => onChange({ pillars: brief.pillars.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  return (
    <>
      <BriefCard
        title={PART_TITLES.what_it_is}
        action={again("what_it_is", PART_TITLES.what_it_is)}
        missing={!brief.what_it_is.trim()}
        view={<p>{brief.what_it_is}</p>}
        edit={({ first }) => <Textarea id={first} aria-label={PART_TITLES.what_it_is} value={brief.what_it_is} onChange={(e) => onChange({ what_it_is: e.target.value })} rows={3} autoFocus />}
      />
      <BriefCard
        title={PART_TITLES.who_its_for}
        action={again("who_its_for", PART_TITLES.who_its_for)}
        missing={!brief.who_its_for.trim()}
        view={<p>{brief.who_its_for}</p>}
        edit={({ first }) => <Textarea id={first} aria-label={PART_TITLES.who_its_for} value={brief.who_its_for} onChange={(e) => onChange({ who_its_for: e.target.value })} rows={2} autoFocus />}
      />
      <BriefCard
        title={PART_TITLES.pillars}
        action={again("pillars", PART_TITLES.pillars)}
        hint="Three angles. Every video takes one of them."
        view={
          <ul className="space-y-2">
            {brief.pillars.map((p, i) => (
              <li key={i}>
                <span className="block font-semibold">{p.name}</span>
                <span className="block text-ink-secondary">{p.description}</span>
                {p.example ? <span className="block text-ink-secondary">Possible video idea: {p.example}</span> : null}
              </li>
            ))}
          </ul>
        }
        edit={({ first }) => (
          <div className="space-y-4">
            {brief.pillars.map((p, i) => (
              <div key={i} className="space-y-2">
                <Label htmlFor={i === 0 ? first : `pillar-${i}`}>Angle {i + 1}</Label>
                <Input id={i === 0 ? first : `pillar-${i}`} value={p.name} maxLength={40} onChange={(e) => setPillar(i, { name: e.target.value })} autoFocus={i === 0} />
                <Textarea aria-label={`What angle ${i + 1} covers`} value={p.description} rows={2} onChange={(e) => setPillar(i, { description: e.target.value })} />
                <Textarea aria-label={`A possible video idea for angle ${i + 1}`} value={p.example} maxLength={240} rows={2} placeholder="A possible video idea" onChange={(e) => setPillar(i, { example: e.target.value })} />
              </div>
            ))}
          </div>
        )}
      />
      <ListCard title={PART_TITLES.show_off} action={again("show_off", PART_TITLES.show_off)} hint={`One reason per line, at most ${MAX_SHOW_OFF}.`} items={brief.show_off} onChange={(items) => onChange({ show_off: items.slice(0, MAX_SHOW_OFF) })} />
      <JobsCard action={again("jobs", "When people reach for it")} jobs={brief.jobs} onChange={(jobs) => onChange({ jobs })} />
      <HeardCard quotes={brief.heard} onChange={(heard) => onChange({ heard })} />
      <ListCard title="Words your audience uses" action={again("audience_words", "Words your audience uses")} hint="Separated by commas." items={brief.audience_words} separator=", " onChange={(audience_words) => onChange({ audience_words })} />
      <BriefCard
        title="What would stop a scroll"
        action={again("surprising_angle", "What would stop a scroll")}
        hint="It must be true."
        missing={!brief.surprising_angle.trim()}
        view={<p>{brief.surprising_angle}</p>}
        edit={({ first }) => <Textarea id={first} aria-label="What would stop a scroll" value={brief.surprising_angle} onChange={(e) => onChange({ surprising_angle: e.target.value })} rows={3} autoFocus />}
      />
      <BriefCard
        title="How it sounds"
        action={again("tone", "How it sounds")}
        missing={!brief.tone.trim()}
        view={<p>{brief.tone}</p>}
        edit={({ first }) => <Textarea id={first} aria-label="How it sounds" value={brief.tone} onChange={(e) => onChange({ tone: e.target.value })} rows={2} autoFocus />}
      />
      <ListCard
        title="Facts a video may state"
        hint="One per line. Videos about your product use these and nothing else."
        items={brief.facts.map((f) => f.fact)}
        onChange={(facts) => onChange({ facts: facts.map((fact) => ({ fact, source: sourceOf(fact) })) })}
      />
      <ListCard title="Claims we must not make" hint="One per line." items={brief.claims_to_avoid} onChange={(claims_to_avoid) => onChange({ claims_to_avoid })} />
    </>
  );
}

type ListProps = { title: string; hint: string; action?: React.ReactNode; items: string[]; separator?: "\n" | ", "; onChange: (items: string[]) => void };

/** A list edited as plain text. What is typed stays as typed; the brief gets the clean list. */
function ListCard({ title, hint, action, items, separator = "\n", onChange }: ListProps) {
  const [text, setText] = useState(items.join(separator));
  const isLines = separator === "\n";
  const change = (value: string) => {
    setText(value);
    onChange(isLines ? lines(value) : commas(value));
  };

  return (
    <BriefCard
      title={title}
      hint={hint}
      action={action}
      view={
        !items.length ? (
          <None />
        ) : isLines ? (
          <ul className="list-disc space-y-1 pl-5 font-sans text-[15px] leading-relaxed">
            {items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        ) : (
          <p>{items.join(separator)}</p>
        )
      }
      edit={({ first }) => <Textarea id={first} aria-label={title} value={text} onChange={(e) => change(e.target.value)} rows={isLines ? Math.min(8, items.length + 2) : 2} autoFocus />}
    />
  );
}
