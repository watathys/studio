"use client";

import type { AudienceQuote } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "@/components/creators/external-link";
import { BriefCard, PRESS } from "./brief-card";

const PLACE: Record<AudienceQuote["where"], string> = {
  reddit: "Reddit",
  app_review: "App review",
  tiktok: "TikTok",
  youtube: "YouTube",
  forum: "Forum",
  article: "Article",
  other: "Web",
};

type Props = { quotes: readonly AudienceQuote[]; onChange: (quotes: AudienceQuote[]) => void };

/**
 * What real people wrote online about the problem, found before the brief was written. The moments and audience words
 * were built on these. The founder can drop a quote that is not about their users; they cannot write one in, because
 * these are only worth anything as other people's words.
 */
export function HeardCard({ quotes, onChange }: Props) {
  if (!quotes.length) return null;
  const remove = (i: number) => onChange(quotes.filter((_, k) => k !== i));

  return (
    <BriefCard
      title="What people say about the problem"
      hint="Found by searching the web before the brief was written. Remove any that are not about your users."
      view={
        <ul className="space-y-3">
          {quotes.map((q, i) => (
            <li key={`${q.url}-${i}`}>
              <q className="font-semibold">{q.quote}</q>{" "}
              <span className="font-sans text-sm text-ink-secondary">
                {q.situation}. <ExternalLink href={q.url}>{PLACE[q.where]}</ExternalLink>
              </span>
            </li>
          ))}
        </ul>
      }
      edit={({ first }) => (
        <ul className="space-y-3">
          {quotes.map((q, i) => (
            <li key={`${q.url}-${i}`} className="flex items-start justify-between gap-4">
              <q>{q.quote}</q>
              <Button id={i === 0 ? first : undefined} type="button" variant="ghost" size="sm" onClick={() => remove(i)} className={PRESS}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    />
  );
}
