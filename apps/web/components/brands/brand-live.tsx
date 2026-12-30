"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { subscribeLive } from "@/lib/supabase/live";

/**
 * Refreshes the page when this brand's jobs or videos change status (Supabase Realtime), so "writing the brief" turns
 * into the brief by itself. Renders nothing.
 */
export function BrandLive({ brandId }: { brandId: string }) {
  const router = useRouter();
  useEffect(() => {
    const seen = new Map<string, string>();
    const onChange = (e: { eventType: string; new: Record<string, unknown> }) => {
      const id = String(e.new.id ?? "");
      const status = String(e.new.status ?? "");
      if (e.eventType === "UPDATE" && seen.get(id) === status) return; // only status changes matter
      seen.set(id, status);
      router.refresh();
    };
    const filter = `brand_id=eq.${brandId}`;
    return subscribeLive((supabase) =>
      supabase
        .channel(`brand-${brandId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "brand_jobs", filter }, onChange)
        .on("postgres_changes", { event: "*", schema: "public", table: "brand_items", filter }, onChange)
        .on("postgres_changes", { event: "*", schema: "public", table: "brand_item_posts", filter }, onChange)
    );
  }, [brandId, router]);
  return null;
}
