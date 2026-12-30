import { createHash } from "node:crypto";
import { drawingKey, DrawingSchema, namesAnyone, type LibraryDrawing } from "@lore/shared";
import type { DrawingLibrary } from "@lore/ai";
import type { createServiceClient } from "@lore/worker-render/voice";

type Db = ReturnType<typeof createServiceClient>;

const ENTRIES_PER_KIND = 60;
const MAX_QUERY = 6_000;

const orThrow = (what: string, error: { message: string } | null): void => {
  if (error) throw new Error(`${what}: ${error.message}`);
};

/** Who a project is for: decides which drawings it may use, and which names must never leave with a drawing. */
async function ownerOf(db: Db, projectId: string): Promise<{ workspace: string; brand: string | null; names: string[] }> {
  const { data: project, error } = await db.from("projects").select("workspace_id").eq("id", projectId).single();
  orThrow("load project", error);
  const workspace = project!.workspace_id;
  const [space, item, brands] = await Promise.all([
    db.from("workspaces").select("name").eq("id", workspace).maybeSingle(),
    db.from("brand_items").select("brand_id").eq("project_id", projectId).limit(1).maybeSingle(),
    db.from("brands").select("name").eq("workspace_id", workspace),
  ]);
  for (const r of [space, item, brands]) orThrow("load the project's company", r.error);
  return { workspace, brand: item.data?.brand_id ?? null, names: [space.data?.name, ...(brands.data ?? []).map((b) => b.name)].filter((n): n is string => !!n) };
}

/**
 * The drawing library as one project may see it. General drawings are shared between companies; a drawing the designer
 * calls the client's own, or that names the client, stays with them (find_drawings in the migration keeps it so).
 */
export async function supabaseLibrary(db: Db, projectId: string): Promise<DrawingLibrary> {
  const owner = await ownerOf(db, projectId);
  return {
    async find(words) {
      const { data, error } = await db.rpc("find_drawings", { p_workspace: owner.workspace, p_brand: owner.brand, p_words: words.slice(0, MAX_QUERY), p_limit: ENTRIES_PER_KIND });
      orThrow("find drawings", error);
      return data ?? [];
    },

    async load(ids) {
      const { data, error } = await db.from("drawings").select("id, drawing").in("id", ids);
      orThrow("load drawings", error);
      // One that no longer fits today's rules is left out: it is then drawn new.
      return (data ?? []).flatMap((row): LibraryDrawing[] => {
        const parsed = DrawingSchema.safeParse(row.drawing);
        return parsed.success ? [{ id: row.id, drawing: parsed.data }] : [];
      });
    },

    async keep(used, fresh) {
      if (used.length) orThrow("count drawings", (await db.rpc("count_drawing_uses", { p_ids: used })).error);
      if (!fresh.length) return;
      const rows = fresh.map(({ drawing, private: own }) => {
        const shared = !own && !namesAnyone(drawing, owner.names);
        return {
          workspace_id: owner.workspace, brand_id: owner.brand, project_id: projectId,
          kind: drawing.kind, slug: drawing.item.id.slice(0, 80), description: drawing.item.description, drawing: drawing as never,
          shared, fingerprint: createHash("sha256").update(drawingKey(drawing)).digest("hex"),
        };
      });
      const { error } = await db.from("drawings").upsert(rows, { onConflict: "workspace_id,fingerprint", ignoreDuplicates: true });
      orThrow("save drawings", error);
    },
  };
}
