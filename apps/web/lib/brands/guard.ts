import "server-only";
import { UserError } from "@/lib/action-helpers";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Videos made by brand mode are written under a brief and approved in the brand's queue, which checks the words the
 * brand never says and moves the video on to posting. Doing either step from the plain project page would skip both.
 */
export async function assertNotBrandProject(projectId: string): Promise<void> {
  const { data, error } = await createAdminClient().from("brand_items").select("brand_id").eq("project_id", projectId).limit(1).maybeSingle();
  if (error) throw new Error(`brand check failed: ${error.message}`);
  if (data) throw new UserError("This video belongs to a brand. Edit and approve it in the brand's approval queue.");
}
