"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Refreshes the page when this project's jobs or renders change (Supabase Realtime), so the voice and
 * shot list sections update by themselves while a step runs. Renders nothing.
 *
 * A job's progress is rewritten about once a second while it renders, and the render section already follows
 * that live, so a job update only refreshes the page when its STATUS changed (or a job appeared).
 */
export function LiveRefresh({ projectId }: { projectId: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    const refresh = () => router.refresh();
    const seen = new Map<string, string>();
    const onJob = (e: { eventType: string; new: Record<string, unknown> }) => {
      const id = String(e.new.id ?? "");
      const status = String(e.new.status ?? "");
      if (e.eventType === "UPDATE" && seen.get(id) === status) return;
      seen.set(id, status);
      refresh();
    };
    const filter = `project_id=eq.${projectId}`;
    const channel = supabase
      .channel(`project-${projectId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "jobs", filter }, onJob)
      .on("postgres_changes", { event: "*", schema: "public", table: "renders", filter }, refresh)
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [projectId, router]);
  return null;
}
