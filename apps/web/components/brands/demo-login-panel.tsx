"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { LoginStatus } from "@lore/shared";
import { writeBriefAgain } from "@/app/app/(shell)/brands/[id]/brief/actions";
import { checkDemoLogin, removeDemoLogin, saveDemoLogin } from "@/app/app/(shell)/brands/[id]/settings/actions";
import { Button } from "@/components/ui/button";
import { DemoLoginFields, demoLoginFrom, WHY_A_LOGIN } from "./demo-login-fields";
import { RunButton } from "./run-button";

type Props = {
  brandId: string;
  login: { url: string; status: LoginStatus } | null;
  /** There is a brief, and it was written without seeing the pages behind the sign-in. */
  canReadAgain: boolean;
  /** Starts as one line that opens, where the login is an extra and not what the page is about. */
  isFolded?: boolean;
};

const CHECK_EVERY_MS = 5_000;
/** The check normally takes well under a minute. After this many looks it is started again, once. */
const LATE_AFTER = 12;
const GIVE_UP_AFTER = 36;

const STATE: Record<LoginStatus, { text: string; tone: string }> = {
  pending: { text: "Checking that it can sign in. This takes about a minute.", tone: "bg-canvas-subtle" },
  validated: { text: "It works. We use it to look at your product for your brief, and to film how-to videos signed in.", tone: "bg-risk-safe-bg" },
  failed: { text: "It could not sign in with this login. Check the address, username and password, and save it again.", tone: "bg-risk-caution-bg" },
  needs_person: { text: "Your site asks for something only a person can do, like a code from an email. Use a demo account without that step. Until then we only see your public pages.", tone: "bg-risk-review-bg" },
};

/** The demo login used to look at the client's product for the brief, and to film it. Always optional. */
export function DemoLoginPanel({ brandId, login, canReadAgain, isFolded = false }: Props) {
  const [isEditing, setEditing] = useState(false);
  const [isOpen, setOpen] = useState(!isFolded);

  return (
    <section id="demo-login" aria-labelledby="demo-login-heading" className="scroll-mt-24 rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6">
      <h2 id="demo-login-heading" className="text-[15px] font-semibold text-ink">
        {login ? "Demo login" : "Add a demo login"} <span className="font-normal text-ink-muted">(optional)</span>
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-ink-secondary">
        {WHY_A_LOGIN}
      </p>
      {login ? <LoginState brandId={brandId} login={login} canReadAgain={canReadAgain} onReplace={() => setEditing(true)} /> : null}
      {!login && !isOpen ? (
        <Button type="button" variant="outline" className="mt-4" onClick={() => setOpen(true)}>
          Add a demo login
        </Button>
      ) : null}
      {(!login && isOpen) || isEditing ? <LoginForm brandId={brandId} url={login?.url ?? ""} /> : null}
    </section>
  );
}

function LoginState({ brandId, login, canReadAgain, onReplace }: { brandId: string; login: NonNullable<Props["login"]>; canReadAgain: boolean; onReplace: () => void }) {
  const status = useStatus(brandId, login.status);
  return (
    <div className="mt-4">
      <p role="status" className={`rounded-xl px-4 py-3 text-sm text-ink ${STATE[status].tone}`}>
        {STATE[status].text}
      </p>
      {status === "validated" && canReadAgain ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-border bg-accent-subtle px-4 py-3">
          <p className="text-sm text-ink">Your brief was written without seeing the pages behind your sign-in.</p>
          <RunButton
            action={writeBriefAgain.bind(null, brandId)}
            then={`/app/brands/${brandId}/brief`}
            confirm="Look at your product signed in and write a new draft? Changes you made to the current draft are not copied into it. An approved brief stays in use until you approve the new one."
          >
            Write the brief again with it
          </RunButton>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm text-ink-secondary">{login.url}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={onReplace}>
            Use another login
          </Button>
          <RunButton action={removeDemoLogin.bind(null, brandId)} variant="ghost" confirm="Remove this login? After that we only see your public pages.">
            Remove
          </RunButton>
        </div>
      </div>
    </div>
  );
}

/** Follows the check until it is settled. */
function useStatus(brandId: string, initial: LoginStatus): LoginStatus {
  const [status, setStatus] = useState(initial);
  useEffect(() => {
    if (status !== "pending") return;
    let looks = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isGone = false;
    const look = async () => {
      looks++;
      const r = await checkDemoLogin(brandId, looks === LATE_AFTER);
      if (isGone) return;
      if (r.ok && r.status && r.status !== "pending") return setStatus(r.status);
      if (looks < GIVE_UP_AFTER) timer = setTimeout(look, CHECK_EVERY_MS);
    };
    timer = setTimeout(look, CHECK_EVERY_MS);
    return () => {
      isGone = true;
      clearTimeout(timer);
    };
  }, [brandId, status]);
  return status;
}

function LoginForm({ brandId, url }: { brandId: string; url: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      // Before the page is ready a plain submit must not put the password in the address.
      method="post"
      className="mt-5 max-w-md space-y-4"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        const login = demoLoginFrom(new FormData(e.currentTarget));
        start(async () => {
          setError(null);
          const r = await saveDemoLogin(brandId, login);
          if (r.ok) router.refresh();
          else setError(r.error);
        });
      }}
    >
      <DemoLoginFields url={url} />
      <Button type="submit" disabled={pending}>
        {pending ? "Signing in to check it…" : "Save demo login"}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-risk-caution">
          {error}
        </p>
      ) : null}
    </form>
  );
}
