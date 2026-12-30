import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { filmStyles, type Database } from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";

type Client = SupabaseClient<Database>;

export type ProjectListItem = {
  id: string;
  title: string;
  format: string;
  lengthS: number;
  status: string;
  createdAt: string;
};

/** The user's projects, newest first. RLS limits this to their workspaces. */
export async function listProjects(supabase: Client): Promise<ProjectListItem[]> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, title, format, length_s, status, created_at")
    .neq("format", "brand")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`projects query failed: ${error.message}`);
  return data.map((p) => ({ id: p.id, title: p.title, format: p.format, lengthS: p.length_s, status: p.status, createdAt: p.created_at }));
}

export type StyleCard = {
  /** The version a project would use: the newest published one. */
  versionId: string;
  slug: string;
  name: string;
  creator: string;
  kind: string;
  previewUrl: string | null;
};

/**
 * Live styles a film can be built in and that have a published version, for the style step. Style versions are private to their creator, so
 * this reads with the service role; it returns only names, ids and the preview clip.
 */
export async function listStyleCards(): Promise<StyleCard[]> {
  const admin = createAdminClient();
  const { data: styles, error } = await admin
    .from("style_gallery")
    .select("id, slug, name, creator, kind, preview_url")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`styles query failed: ${error.message}`);
  if (!styles.length) return [];
  const { data: versions, error: vError } = await admin
    .from("style_versions")
    .select("id, style_id, version")
    .in("style_id", styles.map((s) => s.id))
    .order("version", { ascending: false });
  if (vError) throw new Error(`style versions query failed: ${vError.message}`);
  const newest = new Map<string, string>();
  for (const v of versions) if (!newest.has(v.style_id)) newest.set(v.style_id, v.id);
  return filmStyles(styles.flatMap((s) => (s.slug ? [{ ...s, slug: s.slug }] : []))).flatMap((s) =>
    newest.has(s.id)
      ? [{ versionId: newest.get(s.id)!, slug: s.slug, name: s.name, creator: s.creator, kind: s.kind, previewUrl: s.preview_url }]
      : [],
  );
}
