import Link from "next/link";
import { notFound } from "next/navigation";
import { IdSchema, submissionIsBusy, submissionIsOpen } from "@lore/shared";
import { AutoRefresh } from "@/components/creators/auto-refresh";
import { Card } from "@/components/creators/form-bits";
import { PackUploader } from "@/components/creators/pack-uploader";
import { ProofForm } from "@/components/creators/proof-form";
import { SubmissionCard } from "@/components/creators/submission-card";
import { loadMyStyle, loadProofs, loadSubmissions } from "@/lib/creators/data";
import { requireCreatorWithTerms } from "@/lib/creators/session";

export const metadata = { title: "Style · Lore Studio Creators" };

export default async function StylePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  const id = IdSchema.safeParse(rawId);
  if (!id.success) notFound();
  const { supabase, user } = await requireCreatorWithTerms(`/creators/styles/${id.data}`);

  const style = await loadMyStyle(supabase, user.id, id.data);
  if (!style) notFound();
  const [submissions, proofs] = await Promise.all([loadSubmissions(supabase, style.id), loadProofs(supabase, style.id)]);

  const open = submissions.find((s) => submissionIsOpen(s.status));
  const blockedReason = open
    ? open.status === "in_review"
      ? "Version " + open.version + " is waiting for review. You can upload the next one after that."
      : "Version " + open.version + " is still being uploaded or checked."
    : null;
  const pendingProof = proofs.find((p) => p.status === "pending");

  return (
    <>
      <AutoRefresh active={submissions.some((s) => submissionIsBusy(s.status))} />
      <p className="text-sm font-semibold">
        <Link href="/creators/styles" className="underline underline-offset-4">
          My styles
        </Link>
      </p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl font-black leading-none tracking-tight">{style.name}</h1>
        {style.status === "live" ? (
          <Link href={`/styles/${style.slug}`} className="font-semibold underline underline-offset-4">
            View public page
          </Link>
        ) : (
          <span className="text-sm font-semibold text-muted-foreground">Not live yet</span>
        )}
      </div>
      <p className="mt-2 text-muted-foreground">
        {style.kind.toUpperCase()} · lore-style.json slug must be <code className="font-mono">{style.slug}</code>
      </p>

      <section className="mt-10">
        <h2 className="text-2xl font-black">Upload a pack</h2>
        <p className="mt-1 mb-4 text-muted-foreground">
          Run <code className="font-mono">pnpm zip</code> in your style repo and upload the zip. We check it
          automatically, then a person reviews it.
        </p>
        <PackUploader styleId={style.id} blockedReason={blockedReason} />
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-black">Versions</h2>
        {submissions.length ? (
          <div className="mt-4 space-y-4">
            {submissions.map((s) => (
              <SubmissionCard key={s.id} s={s} />
            ))}
          </div>
        ) : (
          <p className="mt-4 text-muted-foreground">Nothing uploaded yet.</p>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-black">Views on your videos</h2>
        <p className="mt-1 mb-4 text-muted-foreground">
          Made videos in this style that did well? Send proof and we will show the number on your style page once
          we have checked it.
        </p>
        {style.views_verified && style.views_claimed != null ? (
          <p className="mb-4 font-semibold">
            Shown on your page: {style.views_claimed.toLocaleString("en-US")} views (verified).
          </p>
        ) : null}
        {pendingProof ? (
          <Card>
            <p className="font-bold">
              {pendingProof.claimed_views.toLocaleString("en-US")} views are waiting to be checked.
            </p>
          </Card>
        ) : (
          <ProofForm styleId={style.id} />
        )}
        {proofs.filter((p) => p.status === "rejected").slice(0, 1).map((p) => (
          <p key={p.id} className="mt-4 text-sm text-muted-foreground">
            Your last claim ({p.claimed_views.toLocaleString("en-US")} views) was not accepted
            {p.reviewer_note ? `: ${p.reviewer_note}` : "."}
          </p>
        ))}
      </section>
    </>
  );
}
