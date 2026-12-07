"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { startProject } from "@/app/app/projects/actions";
import { Button } from "@/components/ui/button";

/** Makes a draft project and opens it. On success the server redirects, so only a failure comes back. */
export function NewProjectButton({ size = "default" }: { size?: "default" | "lg" }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        variant="brand"
        size={size}
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const res = await startProject();
            if (res?.error) setError(res.error);
          });
        }}
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
        New project
      </Button>
      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
