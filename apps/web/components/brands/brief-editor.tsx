"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MAX_SEEN_CHARS, MAX_SEEN_PARTS, normalizeSourceUrl, type BrandBrief, type BriefPart } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { approveBrief, correctBrief, refreshBriefPart, restoreBriefPart, saveBrief } from "@/app/app/(shell)/brands/[id]/brief/actions";
import { PRESS } from "./brief-card";
import { BriefCorrection } from "./brief-correction";
import { BriefDetails } from "./brief-details";
import { BriefNotes } from "./brief-notes";
import { BriefSummary } from "./brief-summary";
import type { Refresher } from "./refresh-part";

type Status = "clean" | "dirty" | "saved" | "fixed";
/** Earlier versions of one part, the newest last. */
type Seen = Partial<Record<BriefPart, BrandBrief[BriefPart][]>>;
type Props = {
  brandId: string;
  brandName: string;
  briefId: string;
  version: number;
  initial: BrandBrief;
  sources: number;
  /** Pages behind the client's sign-in the brief was written from. */
  signedInPages: string[];
};

/**
 * The draft brief on one short page: read it, have a part written again, say what is wrong in one box, approve. Saving a
 * change made by hand carries it through to the rest of the brief, so it is read once more before it can be approved.
 * Everything else we noted is folded away underneath.
 */
export function BriefEditor({ brandId, brandName, briefId, version, initial, sources, signedInPages }: Props) {
  const router = useRouter();
  const [brief, setBrief] = useState(initial);
  const [correction, setCorrection] = useState("");
  /** Goes up when we rewrite the brief, so the fields below start again from the new text. */
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("clean");
  const [isSaving, startSaving] = useTransition();
  const [isFixing, startFixing] = useTransition();
  const [isRefreshing, startRefreshing] = useTransition();
  const [seen, setSeen] = useState<Seen>({});
  const [working, setWorking] = useState<BriefPart | null>(null);
  const [fresh, setFresh] = useState<BriefPart | null>(null);

  const change = (patch: Partial<BrandBrief>) => {
    setStatus("dirty");
    setFresh(null);
    setBrief((b) => ({ ...b, ...patch }));
  };

  /** The brief as we wrote it, in place of what is on screen. */
  const show = (next: BrandBrief) => {
    setBrief(next);
    setRound((n) => n + 1);
  };

  const refresh = (part: BriefPart) =>
    startRefreshing(async () => {
      setError(null);
      setWorking(part);
      const before = [...(seen[part] ?? []), brief[part]].slice(-MAX_SEEN_PARTS);
      const r = await refreshBriefPart(brandId, briefId, brief, part, before.map((v) => JSON.stringify(v).slice(0, MAX_SEEN_CHARS)));
      setWorking(null);
      if (!r.ok) return setError(r.error);
      setSeen((s) => ({ ...s, [part]: before }));
      setFresh(part);
      show(r.brief);
    });

  const undo = (part: BriefPart) =>
    startRefreshing(async () => {
      const last = seen[part]?.at(-1);
      if (last === undefined) return;
      setError(null);
      const back = { ...brief, [part]: last };
      const r = await restoreBriefPart(brandId, briefId, back, part);
      if (!r.ok) return setError(r.error);
      setSeen((s) => ({ ...s, [part]: [...(s[part] ?? []).slice(0, -1), brief[part]] }));
      setFresh(null);
      show(back);
    });

  const fix = () =>
    startFixing(async () => {
      setError(null);
      const r = await correctBrief(brandId, briefId, brief, correction);
      if (!r.ok) return setError(r.error);
      show(r.brief);
      setCorrection("");
      setFresh(null);
      setStatus("fixed");
    });

  const save = () =>
    startSaving(async () => {
      setError(null);
      const r = await saveBrief(brandId, briefId, brief);
      if (!r.ok) return setError(r.error);
      show(r.brief);
      setStatus("saved");
    });

  const approve = () => {
    if (correction.trim()) return setError("You wrote something in the box. Press “Fix it” first, or empty the box.");
    startSaving(async () => {
      setError(null);
      const r = await approveBrief(brandId, briefId, brief);
      if (!r.ok) return setError(r.error);
      router.push(`/app/brands/${brandId}/ideas`);
    });
  };

  const isBusy = isSaving || isFixing || isRefreshing;
  const isDirty = status === "dirty";
  const refresher: Refresher = { onRefresh: refresh, onUndo: undo, working, fresh, isBusy };
  const privateFacts = brief.facts.filter((f) => f.source !== null && signedInPages.some((url) => normalizeSourceUrl(url) === normalizeSourceUrl(f.source!)));

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <header className="mb-8">
        <h2 className="type-display text-[clamp(2rem,3.6vw,2.75rem)] text-navy-950">Here’s how we see {brandName}</h2>
        <p className="mt-2 text-[15px] text-ink-secondary">
          We read {sources} {sources === 1 ? "page" : "pages"}. If this sounds like you, approve it and we’ll come up with ideas.
        </p>
      </header>

      <div aria-busy={isFixing || isSaving} className={isFixing || isSaving ? "opacity-50 transition-opacity motion-reduce:transition-none" : "transition-opacity motion-reduce:transition-none"}>
        <BriefSummary brief={brief} refresher={refresher} />
      </div>

      {privateFacts.length ? <PrivateFacts facts={privateFacts.map((f) => f.fact)} /> : null}

      <BriefCorrection value={correction} onChange={setCorrection} onSend={fix} isFixing={isFixing} isBusy={isSaving || isRefreshing} isFixed={status === "fixed"} />

      <BriefNotes>
        <fieldset disabled={isBusy} className="min-w-0 space-y-3">
          <legend className="sr-only">Everything we noted</legend>
          <BriefDetails key={round} brief={brief} onChange={change} refresher={refresher} />
        </fieldset>
      </BriefNotes>

      <div className="-mx-1 mt-6 border-t border-border bg-canvas px-1 py-3 sm:py-4 md:sticky md:bottom-0">
        {error ? (
          <p role="alert" className="mb-3 text-sm text-risk-caution">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="default" size="lg" disabled={isBusy} onClick={isDirty ? save : approve} className={`px-5 ${PRESS}`}>
            {isSaving ? "Saving…" : isDirty ? "Save changes" : "Approve"}
          </Button>
          <span aria-live="polite" className="text-sm text-ink-secondary">
            {isDirty
              ? isSaving
                ? "We’re making the rest of the brief match. This takes about half a minute."
                : "You have changes that are not saved."
              : status === "saved"
                ? "Saved, and the rest of the brief matches. Have another look, then approve."
                : `Draft, version ${version}. You can change it later.`}
          </span>
        </div>
      </div>
    </form>
  );
}

/** Always in sight: what only customers can see must never end up in a public video by accident. */
function PrivateFacts({ facts }: { facts: string[] }) {
  return (
    <section aria-label="Read behind your sign-in" className="mt-6 rounded-2xl border border-risk-review-border bg-risk-review-bg px-4 py-3 text-sm text-ink">
      <p className="font-semibold">We read these behind your sign-in. Is it fine to say them in a public video?</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      <p className="mt-1 text-ink-secondary">If one should stay private, say so in the box below.</p>
    </section>
  );
}
