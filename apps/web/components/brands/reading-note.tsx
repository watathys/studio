import { ReadingNoteSchema, type TourNote as Tour } from "@lore/shared";

const pages = (n: number, what: string) => `${n} ${what}${n === 1 ? "page" : "pages"}`;

/** What we saw when we walked through the live site, and what kept us from seeing more. */
export function TourNote({ value }: { value: unknown }) {
  const parsed = ReadingNoteSchema.safeParse(value ?? {});
  const tour: Tour | null = parsed.success ? parsed.data.tour : null;
  if (!tour) return null;
  const seen = [tour.signed_in_pages ? pages(tour.signed_in_pages, "signed-in ") : "", tour.public_pages ? pages(tour.public_pages, "public ") : ""].filter(Boolean).join(" and ");
  // A walk past public pages only is nothing the founder has to know or do something about.
  if (!tour.signed_in_pages && !tour.problem) return null;

  return (
    <section aria-label="What we saw on your site" className={`space-y-1 rounded-2xl border px-4 py-3 text-sm text-ink ${tour.problem ? "border-risk-review-border bg-risk-review-bg" : "border-border bg-canvas-card"}`}>
      {seen ? <p>We walked through your live site and took notes on {seen}.</p> : null}
      {tour.signed_in_pages ? <p>This brief is used for public videos. Before you approve it, check that nothing in it belongs to a customer or should stay private.</p> : null}
      {tour.problem ? (
        <p>{tour.problem}</p>
      ) : null}
    </section>
  );
}

/**
 * Tells the founder what we kept out while reading their repo: files we never opened because they look like secrets,
 * keys we removed from the text we did read, and a starter-template README we ignored. Shows nothing if there is none.
 */
export function ReadingNote({ value }: { value: unknown }) {
  const parsed = ReadingNoteSchema.safeParse(value ?? {});
  if (!parsed.success) return null;
  const { skipped_sensitive: files, redactions, skipped_template_readme: template } = parsed.data;
  if (!files.length && !redactions && !template) return null;

  return (
    <section aria-label="What we kept out" className="space-y-3 rounded-2xl border border-risk-review-border bg-risk-review-bg px-4 py-3 text-sm text-ink">
      {files.length ? (
        <div className="space-y-1">
          <p className="font-semibold">
            We skipped {files.length === 1 ? "1 file" : `${files.length} files`} that look like secrets. We never opened {files.length === 1 ? "it" : "them"} or sent {files.length === 1 ? "it" : "them"} anywhere.
          </p>
          <ul className="list-disc pl-5 font-mono text-xs">
            {files.slice(0, 8).map((f) => (
              <li key={f}>{f}</li>
            ))}
            {files.length > 8 ? <li>and {files.length - 8} more</li> : null}
          </ul>
          <p>
            Anyone who can see this repository can read them. Remove them from the repo, then make new keys: deleting a file does not remove it
            from the history.
          </p>
        </div>
      ) : null}
      {redactions ? (
        <p>
          We removed {redactions === 1 ? "1 key" : `${redactions} keys`} from your docs before reading them. Treat {redactions === 1 ? "it" : "them"} as
          exposed and replace {redactions === 1 ? "it" : "them"}.
        </p>
      ) : null}
      {template ? <p>Your README is the starter template, so we read your site&rsquo;s front page instead.</p> : null}
    </section>
  );
}
