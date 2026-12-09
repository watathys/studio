import { redirect } from "next/navigation";
import { listBrands } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";

/** The app opens on your business. With none yet, it opens on connecting one. */
export default async function AppIndex() {
  const brands = await listBrands(await createClient());
  redirect(brands[0] ? `/app/brands/${brands[0].brand.id}` : "/app/brands/new");
}
