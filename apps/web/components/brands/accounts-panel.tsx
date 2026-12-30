import { PLATFORM_LABELS } from "@lore/shared";
import { disconnectAccount } from "@/app/app/(shell)/brands/[id]/settings/actions";
import { Button } from "@/components/ui/button";
import type { AccountView } from "@/lib/social/accounts";
import { RunButton } from "./run-button";

type Props = { brandId: string; accounts: readonly AccountView[]; isDryRun: boolean; message: { tone: "good" | "bad"; text: string } | null };

/** The accounts this brand posts to, one per platform. */
export function AccountsPanel({ brandId, accounts, isDryRun, message }: Props) {
  return (
    <section id="accounts" aria-labelledby="accounts-heading" className="scroll-mt-24 rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6">
      <h2 id="accounts-heading" className="text-[15px] font-semibold text-ink">
        Social accounts
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-ink-secondary">Finished videos post here on the day you pick. Lore never posts a video you have not put on the calendar.</p>
      {message ? (
        <p role={message.tone === "bad" ? "alert" : "status"} className={message.tone === "bad" ? "mt-4 rounded-xl bg-risk-caution-bg px-4 py-3 text-sm text-ink" : "mt-4 rounded-xl bg-risk-safe-bg px-4 py-3 text-sm text-ink"}>
          {message.text}
        </p>
      ) : null}
      {isDryRun ? <DryRunNote className="mt-4" /> : null}
      <ul className="mt-4 divide-y divide-border-subtle">
        {accounts.map((a) => (
          <li key={a.platform} className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
            <div className="min-w-0">
              <p className="font-medium text-ink">{PLATFORM_LABELS[a.platform]}</p>
              <AccountState account={a} />
            </div>
            <AccountAction brandId={brandId} account={a} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function AccountState({ account }: { account: AccountView }) {
  if (account.state === "connected") return <p className="truncate text-sm text-ink-secondary">Posting as @{account.handle}</p>;
  if (account.state === "expired") return <p className="text-sm text-risk-caution">The sign-in to @{account.handle} ran out. Connect it again.</p>;
  if (account.state === "not_set_up") return <p className="text-sm text-ink-secondary">Not available yet. This server has no {PLATFORM_LABELS[account.platform]} app keys.</p>;
  return <p className="text-sm text-ink-secondary">Not connected</p>;
}

function AccountAction({ brandId, account }: { brandId: string; account: AccountView }) {
  if (account.state === "not_set_up") return null;
  const name = PLATFORM_LABELS[account.platform];
  // A plain link: it leaves our site, so it must not be loaded ahead.
  const connect = (label: string) => (
    <Button asChild variant="outline">
      <a href={`/api/social/${account.platform}/connect?brand=${brandId}`}>{label}</a>
    </Button>
  );
  if (account.state === "not_connected") return connect(`Connect ${name}`);
  return (
    <div className="flex flex-wrap gap-2">
      {account.state === "expired" ? connect("Connect again") : null}
      <RunButton action={disconnectAccount.bind(null, brandId, account.platform)} variant="ghost" confirm={`Disconnect ${name}? Videos on the calendar stay there, but are not posted to ${name}.`}>
        Disconnect
      </RunButton>
    </div>
  );
}

/** Says that posting is only rehearsed on this server. */
export function DryRunNote({ className = "" }: { className?: string }) {
  return (
    <p className={`rounded-xl border border-risk-review-border bg-risk-review-bg px-4 py-3 text-sm text-ink ${className}`}>
      <span className="font-semibold">Posting is a rehearsal on this server.</span> Videos go through every step on their day, but nothing reaches your accounts.
    </p>
  );
}
