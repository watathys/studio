"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-helpers";

type Props = Omit<React.ComponentProps<typeof Button>, "onClick" | "type"> & {
  /** A server action with its arguments already bound. */
  action: () => Promise<ActionResult>;
  /** Asked before running, for things that are hard to undo. */
  confirm?: string;
  /** Where to go when it worked, instead of staying and refreshing. */
  then?: string;
};

/** A button that runs a server action, shows what went wrong under itself, and refreshes the page (or goes on) when it worked. */
export function RunButton({ action, confirm, then, children, ...props }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        disabled={pending || props.disabled}
        {...props}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const r = await action();
            if (r.ok && then) router.push(then);
            else if (r.ok) router.refresh();
            else setError(r.error);
          });
        }}
      >
        {pending ? "Working…" : children}
      </Button>
      {error ? (
        <span role="alert" className="max-w-xs text-sm text-risk-caution">
          {error}
        </span>
      ) : null}
    </span>
  );
}
