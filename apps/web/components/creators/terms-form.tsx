"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { acceptTermsAction } from "@/app/creators/terms/actions";
import { FormError } from "./form-bits";

export function TermsForm({ sharePercent }: { sharePercent: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [revenueShare, setRevenueShare] = useState(false);
  const [rights, setRights] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    start(async () => {
      const res = await acceptTermsAction({ revenueShare, rights });
      if (res.ok) router.push("/creators/styles");
      else setError(res.error);
    });
  }

  return (
    <form
      action={submit}
      className="space-y-4"
    >
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={revenueShare}
          onChange={(e) => setRevenueShare(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-[var(--brand)]"
        />
        <span>
          I accept the partner terms, including the revenue share of <strong>{sharePercent}</strong>.
        </span>
      </label>
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={rights}
          onChange={(e) => setRights(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-[var(--brand)]"
        />
        <span>I own my styles, or I have the right to license them to Lore Studio on these terms.</span>
      </label>
      <FormError message={error} />
      <Button type="submit" size="lg" disabled={pending || !revenueShare || !rights}>
        {pending ? "Saving…" : "Accept and continue"}
      </Button>
    </form>
  );
}
