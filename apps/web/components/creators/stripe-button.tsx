"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { openStripeDashboardAction, startPayoutSetupAction } from "@/app/creators/dashboard/actions";
import { FormError } from "./form-bits";

/** Sends the creator to Stripe (to set up payouts, or to see their Stripe dashboard) with a one-time link. */
export function StripeButton({ mode, label }: { mode: "setup" | "dashboard"; label: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function go() {
    setError(null);
    start(async () => {
      const res = await (mode === "setup" ? startPayoutSetupAction() : openStripeDashboardAction());
      if (res.ok) window.location.assign(res.url);
      else setError(res.error);
    });
  }

  return (
    <div className="space-y-2">
      <Button type="button" onClick={go} disabled={pending} variant={mode === "setup" ? "brand" : "outline"}>
        {pending ? "One moment…" : label}
      </Button>
      <FormError message={error} />
    </div>
  );
}
