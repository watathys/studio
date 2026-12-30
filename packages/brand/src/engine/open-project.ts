import { FORMAT_OF_KIND, type Brand, type BrandItem } from "@lore/shared";
import type { ScriptStore } from "./store";

/** The project of an approved idea, made when it has none yet. Null when another run was first: then this one leaves it alone. */
export async function openProject(store: ScriptStore, brand: Brand, item: BrandItem, actor: string): Promise<string | null> {
  if (item.project_id) return item.project_id;
  const projectId = await store.createProject({
    workspaceId: brand.workspace_id,
    createdBy: actor,
    title: item.title,
    format: FORMAT_OF_KIND[item.kind],
    idea: item.idea,
    styleVersionId: brand.style_version_id,
    lengthS: item.length_s,
    voiceId: brand.voice_id,
  });
  if (await store.linkProject(item.id, projectId)) return projectId;
  await store.deleteProject(projectId);
  return null;
}
