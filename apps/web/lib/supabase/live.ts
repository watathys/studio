import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "./client";

/**
 * Subscribes to a Realtime channel as the signed-in user; returns the function that stops it. The session is read
 * first: on a full page load a channel that joins before the token is there joins as nobody, and row level security
 * then hides every change from it.
 */
export function subscribeLive(build: (supabase: ReturnType<typeof createClient>) => RealtimeChannel): () => void {
  const supabase = createClient();
  let channel: RealtimeChannel | null = null;
  let stopped = false;
  void supabase.realtime
    .setAuth()
    .catch((e: unknown) => console.warn("[live] could not read the session:", e))
    .then(() => {
      if (!stopped) channel = build(supabase).subscribe();
    });
  return () => {
    stopped = true;
    if (channel) void supabase.removeChannel(channel);
  };
}
