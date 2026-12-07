import { notFound, redirect } from "next/navigation";
import { loadBrandFor } from "@/lib/brands/context";
import { loadBriefs, loadItems } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";

/** The brand's home is wherever the next step is. */
export default async function BrandHome({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();

  const briefs = await loadBriefs(supabase, brand.id);
  if (!briefs.some((b) => b.status === "approved")) redirect(`/app/brands/${brand.id}/brief`);
  const items = await loadItems(supabase, brand.id);
  if (items.some((i) => i.status === "in_review" || i.status === "needs_attention" || i.status === "failed")) redirect(`/app/brands/${brand.id}/queue`);
  redirect(`/app/brands/${brand.id}/calendar`);
}
