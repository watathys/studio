"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CREATOR_PROOFS_BUCKET, MAX_PROOF_BYTES } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { startProofScreenshotAction, submitViewProofAction } from "@/app/creators/styles/[id]/actions";
import { createClient } from "@/lib/supabase/client";
import { Field, FormError } from "./form-bits";

/** "These videos in my style got N views." Shown to nobody until a reviewer has checked the proof. */
export function ProofForm({ styleId }: { styleId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function submit(form: FormData) {
    setError(null);
    start(async () => {
      try {
        let screenshotPath: string | null = null;
        const file = form.get("screenshot");
        if (file instanceof File && file.size > 0) {
          if (file.size > MAX_PROOF_BYTES) return setError(`The screenshot must be under ${MAX_PROOF_BYTES / 1024 / 1024} MB.`);
          const started = await startProofScreenshotAction(styleId, file.type, file.size);
          if (!started.ok) return setError(started.error);
          const { error: uploadError } = await createClient()
            .storage.from(CREATOR_PROOFS_BUCKET)
            .uploadToSignedUrl(started.path, started.token, file, { contentType: file.type });
          if (uploadError) return setError("The screenshot upload failed. Try again.");
          screenshotPath = started.path;
        }
        const res = await submitViewProofAction(
          styleId,
          {
            claimed_views: String(form.get("claimed_views") ?? ""),
            evidence_url: String(form.get("evidence_url") ?? "").trim() || null,
            note: String(form.get("note") ?? ""),
          },
          screenshotPath,
        );
        if (res.ok) {
          setSent(true);
          router.refresh();
        } else setError(res.error);
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  if (sent) return <p role="status" className="font-semibold">Thanks. We will check it and get back to you.</p>;

  return (
    <form action={submit} className="space-y-5">
      <Field label="Total views on videos made in this style" htmlFor="claimed_views">
        <Input id="claimed_views" name="claimed_views" type="number" inputMode="numeric" min={1} required />
      </Field>
      <Field label="Link to where the views show (optional)" htmlFor="evidence_url" hint="A public post or profile.">
        <Input id="evidence_url" name="evidence_url" type="url" placeholder="https://" maxLength={500} />
      </Field>
      <Field label="Screenshot of your analytics (optional)" htmlFor="screenshot" hint="PNG, JPG or WebP. Add a link, a screenshot, or both.">
        <Input id="screenshot" name="screenshot" type="file" accept="image/png,image/jpeg,image/webp" className="h-auto py-2" />
      </Field>
      <Field label="Anything we should know (optional)" htmlFor="note">
        <Textarea id="note" name="note" maxLength={1000} className="min-h-20" />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send for checking"}
      </Button>
    </form>
  );
}
