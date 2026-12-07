"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MAX_PACK_BYTES, STYLE_SUBMISSIONS_BUCKET } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { finishUploadAction, startUploadAction } from "@/app/creators/styles/actions";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "./form-bits";

type Phase = "idle" | "preparing" | "uploading" | "queuing";

/** Sends the pack zip straight to storage with a one-time link, then asks the server to queue the checks. */
export function PackUploader({ styleId, blockedReason }: { styleId: string; blockedReason: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const busy = phase !== "idle";

  async function upload(file: File) {
    setError(null);
    if (!/\.zip$/i.test(file.name)) return setError("Choose a .zip of your style repo (run `pnpm zip` in the starter to make one).");
    if (file.size > MAX_PACK_BYTES) return setError(`The zip must be under ${MAX_PACK_BYTES / 1024 / 1024} MB.`);

    try {
      setPhase("preparing");
      const started = await startUploadAction(styleId, file.size);
      if (!started.ok) return setError(started.error);

      setPhase("uploading");
      const { error: uploadError } = await createClient()
        .storage.from(STYLE_SUBMISSIONS_BUCKET)
        .uploadToSignedUrl(started.path, started.token, file, { contentType: "application/zip" });
      if (uploadError) return setError("The upload failed. Check your connection and try again.");

      setPhase("queuing");
      const finished = await finishUploadAction(started.submissionId);
      if (!finished.ok) return setError(finished.error);
      router.refresh();
    } catch {
      setError("The upload failed. Check your connection and try again.");
    } finally {
      setPhase("idle");
      if (input.current) input.current.value = "";
    }
  }

  const label = { idle: "Upload a pack (.zip)", preparing: "Getting ready…", uploading: "Uploading…", queuing: "Queuing checks…" }[phase];

  return (
    <div className="space-y-3">
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip"
        className="sr-only"
        id="pack-file"
        disabled={busy || Boolean(blockedReason)}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <Button type="button" size="lg" disabled={busy || Boolean(blockedReason)} onClick={() => input.current?.click()}>
        {label}
      </Button>
      {blockedReason ? <p className="text-sm text-muted-foreground">{blockedReason}</p> : null}
      <FormError message={error} />
    </div>
  );
}
