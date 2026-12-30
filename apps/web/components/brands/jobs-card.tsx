"use client";

import type { ReactNode } from "react";
import { MAX_BRIEF_JOBS, type BriefJob } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BriefCard, PRESS } from "./brief-card";

type Field = Exclude<keyof BriefJob, "evidence">;

const FIELDS: { key: Field; label: string; placeholder: string }[] = [
  { key: "moment", label: "The moment", placeholder: "Walking to an 8 a.m. class with a quiz first thing" },
  { key: "job", label: "What they are trying to do", placeholder: "Get one more review in before the quiz" },
  { key: "struggle", label: "What goes wrong without it", placeholder: "Reading flashcards while walking, bumping into people" },
  { key: "instead", label: "What they do today", placeholder: "Skim notes on the bus, or skip the review" },
  { key: "fix", label: "What changes with it", placeholder: "They listen to their own notes as a podcast, eyes up" },
];

const EMPTY_JOB: BriefJob = { moment: "", job: "", struggle: "", instead: "", fix: "", evidence: "founder" };

type Props = { jobs: readonly BriefJob[]; onChange: (jobs: BriefJob[]) => void; action?: ReactNode };

/**
 * The moments people reach for the product. Every calendar idea is built on one, so this is the part most worth a
 * founder's correction. A moment the founder changes or adds counts as theirs.
 */
export function JobsCard({ jobs, onChange, action }: Props) {
  const setField = (i: number, key: Field, value: string) =>
    onChange(jobs.map((j, k) => (k === i ? { ...j, [key]: value, evidence: "founder" } : j)));
  const remove = (i: number) => onChange(jobs.filter((_, k) => k !== i));
  const add = () => onChange([...jobs, EMPTY_JOB]);
  const guesses = jobs.filter((j) => j.evidence === "inferred").length;

  return (
    <BriefCard
      title="When people reach for it"
      action={action}
      hint="Every video starts from one of these moments. Make them real: where people are, what goes wrong, what they do today."
      view={
        jobs.length ? (
          <div className="space-y-3">
            <ul className="space-y-3">
              {jobs.map((j, i) => (
                <li key={i}>
                  <span className="font-semibold">{j.moment}.</span>{" "}
                  <span className="text-ink-secondary">
                    {j.struggle} Today: {j.instead.replace(/\.$/, "")}.
                  </span>
                  {j.evidence === "inferred" ? <span className="ml-2 font-sans text-sm text-ink-muted">our guess</span> : null}
                  {j.evidence === "research" ? <span className="ml-2 font-sans text-sm text-ink-muted">people say this</span> : null}
                </li>
              ))}
            </ul>
            {guesses ? (
              <p className="font-sans text-sm text-ink-secondary">
                The ones marked “our guess” were read between the lines. Change any that are not how your users really live.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-ink-secondary">None yet. Add the moments your users reach for it, and the calendar will build on them.</p>
        )
      }
      edit={({ first }) => (
        <div className="space-y-6">
          {jobs.map((j, i) => (
            <fieldset key={i} className="space-y-2 border-t border-border pt-4 first:border-t-0 first:pt-0">
              <legend className="sr-only">Moment {i + 1}</legend>
              {FIELDS.map((f, n) => {
                const id = i === 0 && n === 0 ? first : `job-${i}-${f.key}`;
                return (
                  <div key={f.key} className="space-y-1">
                    <Label htmlFor={id}>{n === 0 ? `Moment ${i + 1}` : f.label}</Label>
                    <Textarea id={id} value={j[f.key]} rows={2} placeholder={f.placeholder} onChange={(e) => setField(i, f.key, e.target.value)} autoFocus={i === 0 && n === 0} />
                  </div>
                );
              })}
              <Button type="button" variant="ghost" size="sm" onClick={() => remove(i)} className={PRESS}>
                Remove this moment
              </Button>
            </fieldset>
          ))}
          {jobs.length < MAX_BRIEF_JOBS ? (
            <Button type="button" variant="outline" size="sm" onClick={add} className={PRESS}>
              Add a moment
            </Button>
          ) : null}
        </div>
      )}
    />
  );
}
