"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { connectAccount, disconnectAccount } from "@/app/app/(shell)/brands/[id]/settings/actions";
import { RunButton } from "./run-button";

type Props = { brandId: string; account: { handle: string; status: string } | null; adapter: "dry-run" | "instagram"; isAdmin: boolean };

/** Which Instagram account this brand posts to. For now only reviewers can connect one. */
export function AccountPanel({ brandId, account, adapter, isAdmin }: Props) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <section id="instagram" aria-labelledby="instagram-heading" className="scroll-mt-24 space-y-3 rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6">
      <h2 id="instagram-heading" className="text-[15px] font-semibold text-ink">Instagram</h2>
      {adapter === "dry-run" ? (
        <p className="rounded-xl border border-risk-review-border bg-risk-review-bg px-4 py-3 text-sm text-ink">
          This server is in <span className="font-semibold">dry-run</span> mode: posting is rehearsed and nothing reaches Instagram. Connecting an account here only records it.
        </p>
      ) : null}

      {account ? (
        <div className="space-y-2">
          <p>
            Posting as <span className="font-semibold">@{account.handle}</span>
            {account.status !== "connected" ? <span className="ml-2 font-semibold text-risk-caution">sign-in expired, connect again</span> : null}
          </p>
          <RunButton action={disconnectAccount.bind(null, brandId)} variant="outline" size="sm" confirm="Stop posting to this account? Auto-post is turned off.">
            Disconnect
          </RunButton>
        </div>
      ) : (
        <p className="text-ink-secondary">No account connected, so videos are made but not posted.</p>
      )}

      {isAdmin ? (
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            const r = await connectAccount(brandId, token);
            setBusy(false);
            if (r.ok) (setToken(""), router.refresh());
            else setError(r.error);
          }}
        >
          <Label htmlFor="token">{account ? "Replace the access token" : "Paste a long-lived access token"}</Label>
          <Input id="token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Instagram access token" />
          <p className="text-sm text-ink-secondary">From the Meta app for an Instagram professional account with publishing permission. It is stored on the server only and is never shown again.</p>
          {error ? (
            <p role="alert" className="text-sm text-risk-caution">
              {error}
            </p>
          ) : null}
          <Button type="submit" variant="outline" disabled={busy || !token.trim()}>
            {busy ? "Checking…" : "Connect"}
          </Button>
        </form>
      ) : !account ? (
        <p className="text-sm text-ink-secondary">Connecting Instagram opens to everyone once the app has passed Meta&rsquo;s review.</p>
      ) : null}
    </section>
  );
}
