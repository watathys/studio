import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@lore/shared";
import type { NotifyStore } from "./types";

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

export function supabaseNotifyStore(db: SupabaseClient<Database>): NotifyStore {
  return {
    async loadProject(projectId) {
      const { data, error } = await db.from("projects").select("title, created_by").eq("id", projectId).maybeSingle();
      if (error) fail("load project", error);
      if (!data) throw new Error(`project ${projectId} not found`);
      const { data: item, error: itemError } = await db.from("brand_items").select("id, brand_id").eq("project_id", projectId).maybeSingle();
      if (itemError) fail("look up the brand", itemError);
      return { title: data.title, createdBy: data.created_by, ...(item ? { brandItem: { brandId: item.brand_id, itemId: item.id } } : {}) };
    },
    async emailOf(profileId) {
      const { data, error } = await db.auth.admin.getUserById(profileId);
      if (error) fail("look up the owner's email", error);
      return data.user?.email ?? null;
    },
    async subscriptionsOf(profileId) {
      const { data, error } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("profile_id", profileId);
      if (error) fail("load push subscriptions", error);
      return data ?? [];
    },
    async removeSubscription(id) {
      const { error } = await db.from("push_subscriptions").delete().eq("id", id);
      if (error) fail("remove push subscription", error);
    },
  };
}
