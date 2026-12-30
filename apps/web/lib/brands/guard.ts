import "server-only";
import { UserError } from "@/lib/action-helpers";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Videos made by brand mode are written under a brief and approved in the brand's Video generation tab, which checks the
 * facts and moves the video on to Review. Doing either step from the plain project page would skip both.
 */
export async function assertNotBrandProject(projectId: string): Promise<void> {
  const { data, error } = await createAdminClient().from("brand_items").select("brand_id").eq("project_id", projectId).limit(1).maybeSingle();
  if (error) throw new Error(`brand check failed: ${error.message}`);
  if (data) throw new UserError("This video belongs to a brand. Work on it in the brand's own tabs.");
}
