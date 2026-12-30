import { BadgeCheck } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { BriefEditor } from "@/components/brands/brief-editor";
import { BriefNotes } from "@/components/brands/brief-notes";
import { BriefSummary } from "@/components/brands/brief-summary";
import { DemoLoginPanel } from "@/components/brands/demo-login-panel";
import { ReadingNote, TourNote } from "@/components/brands/reading-note";
import { ReadingSteps } from "@/components/brands/reading-steps";
import { RunButton } from "@/components/brands/run-button";
import { brandPage } from "@/lib/brands/context";
import { loadBriefs, loadJobs } from "@/lib/brands/data";
import { loadLogin } from "@/lib/brands/logins";
import { loadReadings, signedInPages, wasSeenSignedIn } from "@/lib/brands/reading";
import { editApprovedBrief, writeBriefAgain } from "./actions";

export const metadata = { title: "Brand Brief · Lore Studio" };
/** A correction rewrites the brief while the founder waits. */
export const maxDuration = 180;

const WHAT_IT_IS = "One short page on what you do and what we would make. Nothing is made until you approve it.";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ login?: string }> };

export default async function BriefPage({ params, searchParams }: Props) {
  const [{ supabase, brandId, brand: loading }, query] = await Promise.all([brandPage(params), searchParams]);
  const [brand, briefs, jobs, login, readings] = await Promise.all([
    loading,
    loadBriefs(supabase, brandId),
    loadJobs(supabase, brandId),
    loading.then((b) => loadLogin(b.id)),
    loadReadings(supabase, brandId),
  ]);

  const draft = briefs[0]?.status === "draft" ? briefs[0] : null;
  const approved = briefs.find((b) => b.status === "approved") ?? null;
  const reading = jobs.active.find((j) => j.kind === "brief") ?? null;

  /** Asked for here until a brief has been written with it; after that it lives in Settings. */
  const loginPanel = (note: unknown, hasBrief: boolean) =>
    login && hasBrief && wasSeenSignedIn(note) ? null : (
      <DemoLoginPanel key={login?.updated_at ?? "none"} brandId={brand.id} login={login ? { url: login.login_url, status: login.status } : null} canReadAgain={hasBrief && !reading} isFolded />
    );

  const lostLogin =
    query.login === "lost" && !login ? (
      <p role="alert" className="mb-6 max-w-xl rounded-2xl border border-risk-review-border bg-risk-review-bg px-4 py-3 text-sm text-ink">
        Your demo login could not be saved just now, so your brief is written from your public pages. {briefs.length ? "Add it again below." : "You can add it again once the brief is here."}
      </p>
    ) : null;

  /** A login that does not work is worth seeing first; one that was never given can wait until the end. */
  const isLoginFirst = login?.status === "failed";

  if (draft) {
    const data = readings.get(draft.id);
    const sources = Array.isArray(data?.sources) ? data.sources.length : 0;
    return (
      <div className="space-y-8">
        <ReadingNote value={data?.reading_note} />
        <TourNote value={data?.reading_note} />
        {lostLogin}
        {isLoginFirst ? loginPanel(data?.reading_note, true) : null}
        {approved ? (
          <p className="rounded-2xl border border-accent-border bg-accent-subtle px-4 py-3 text-sm text-ink">
            Version {approved.version} is still the one in use. This draft takes over when you approve it.
          </p>
        ) : null}
        <BriefEditor key={draft.id} brandId={brand.id} brandName={brand.name} briefId={draft.id} version={draft.version} initial={draft.body} sources={sources} signedInPages={signedInPages(data?.sources)} />
        {isLoginFirst ? null : loginPanel(data?.reading_note, true)}
      </div>
    );
  }

  if (approved) {
    const b = approved.body;
    const note = readings.get(approved.id);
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
          <TourNote value={note?.reading_note} />
          {isLoginFirst ? loginPanel(note?.reading_note, true) : null}
          <BriefSummary brief={b} />
          <BriefNotes>
            <dl className="divide-y divide-border rounded-2xl border border-border bg-canvas-card px-5 shadow-subtle sm:px-6">
              <Noted term="When people reach for it" items={b.jobs.map((j) => j.moment)} />
              <Noted term="What would stop a scroll" items={[b.surprising_angle]} />
              <Noted term="Words your audience uses" items={b.audience_words.length ? [b.audience_words.join(", ")] : []} />
              <Noted term="How it sounds" items={[b.tone]} />
              <Noted term="Facts a video may state" items={b.facts.map((f) => f.fact)} />
              <Noted term="Claims we must not make" items={b.claims_to_avoid} />
            </dl>
          </BriefNotes>
          {isLoginFirst ? null : loginPanel(note?.reading_note, true)}
        </div>
      </>
    );
  }

  if (reading) {
    const source = brand.source_kind === "github" ? (brand.github_repo ?? "your repository") : hostOf(brand.source_url);
    return (
      <>
        <PageHeader title="Brand Brief" description={WHAT_IT_IS} />
        {lostLogin}
        <ReadingSteps kind={brand.source_kind} source={source} startedAt={reading.created_at} />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Brand Brief" description={WHAT_IT_IS} />
      {lostLogin}
      <EmptyState
        title="There is no brief yet"
        action={<RunButton action={writeBriefAgain.bind(null, brand.id)}>Read {brand.source_kind === "github" ? "the repo" : "the site"} and write it</RunButton>}
      >
        It takes a few minutes. Lore only reads; it never changes anything in your {brand.source_kind === "github" ? "repository" : "site"}.
      </EmptyState>
      <div className="mt-6">{loginPanel(null, false)}</div>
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

function Noted({ term, items }: { term: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[13rem_1fr]">
      <dt className="text-sm font-semibold text-ink-secondary">{term}</dt>
      <dd className="space-y-1.5 text-[15px] leading-relaxed text-ink">
        {items.map((item) => (
          <p key={item}>{item}</p>
        ))}
      </dd>
    </div>
  );
}
