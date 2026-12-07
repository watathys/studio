import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HookLetterSchema, type Database, type Hook, type ScriptLine, ScriptBodySchema } from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";

type Client = SupabaseClient<Database>;

export type ProjectContext = {
  id: string;
  title: string;
  format: Database["public"]["Tables"]["projects"]["Row"]["format"];
  idea: string;
  lengthS: number;
  status: string;
  voiceId: string | null;
  /** The chosen style (null until the style step). */
  styleVersionId: string | null;
  styleSlug: string;
  /** Style guide text. Server-side only: style versions are private to their creator. */
  styleGuide: string | undefined;
};

export type ScriptState = {
  scriptId: string;
  version: number;
  lines: ScriptLine[];
  approvedAt: string | null;
};

/**
 * Loads a project through the user's client, so RLS decides access. The style
 * guide is read with the service role afterwards, because project members who
 * are not the style's creator cannot read `style_versions`.
 */
export async function loadProject(supabase: Client, projectId: string): Promise<ProjectContext | null> {
  const { data: project, error } = await supabase
    .from("projects")
    .select("id, title, format, idea, length_s, status, voice_id, style_version_id")
    .eq("id", projectId)
    .maybeSingle();
  if (error) throw new Error(`project query failed: ${error.message}`);
  if (!project) return null;

  let styleSlug = "default";
  let styleGuide: string | undefined;
  if (project.style_version_id) {
    const admin = createAdminClient();
    const { data: version } = await admin
      .from("style_versions")
      .select("guide_md, style_id")
      .eq("id", project.style_version_id)
      .maybeSingle();
    if (version) {
      styleGuide = version.guide_md || undefined;
      const { data: style } = await admin.from("styles").select("slug").eq("id", version.style_id).maybeSingle();
      if (style) styleSlug = style.slug;
    }
  }

  return {
    id: project.id,
    title: project.title,
    format: project.format,
    idea: project.idea,
    lengthS: project.length_s,
    status: project.status,
    voiceId: project.voice_id,
    styleVersionId: project.style_version_id,
    styleSlug,
    styleGuide,
  };
}

export async function loadLatestScript(supabase: Client, projectId: string): Promise<ScriptState | null> {
  const { data, error } = await supabase
    .from("scripts")
    .select("id, version, body, approved_at")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`script query failed: ${error.message}`);
  if (!data) return null;
  const body = ScriptBodySchema.safeParse(data.body);
  return {
    scriptId: data.id,
    version: data.version,
    lines: body.success ? body.data : [],
    approvedAt: data.approved_at,
  };
}

export async function loadHooks(supabase: Client, projectId: string): Promise<Hook[]> {
  const { data, error } = await supabase
    .from("hooks")
    .select("letter, formula, spoken, on_screen, score")
    .eq("project_id", projectId)
    .order("letter");
  if (error) throw new Error(`hooks query failed: ${error.message}`);
  return (data ?? []).flatMap((h) => {
    const letter = HookLetterSchema.safeParse(h.letter);
    // `score` is the 1-5 rubric score. Anything else is treated as unscored (1).
    return letter.success
      ? [{ letter: letter.data, formula: h.formula, spoken: h.spoken, on_screen: h.on_screen, score: h.score ?? 1 }]
      : [];
  });
}
