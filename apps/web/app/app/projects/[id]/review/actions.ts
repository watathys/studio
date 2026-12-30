"use server";

import { revalidatePath } from "next/cache";
import { HitQuerySchema, IdSchema, NoteTextSchema, type ReviewNote } from "@lore/shared";
import { authed, failResult as fail, projectOrThrow, UserError, type ActionResult } from "@/lib/action-helpers";
import { assertNotBrandProject } from "@/lib/brands/guard";
import { enqueueJob } from "@/lib/jobs";
import { locateOnRender, shotStartOnRender } from "@/lib/review/locate";
import { renderFinal } from "../render-actions";

type Client = Awaited<ReturnType<typeof authed>>;
const NOTE_COLUMNS = "id, render_id, frame, x, y, w, h, shot_id, object_id, note, kind, status, created_at";

const toNote = (row: {
  id: string; render_id: string; frame: number; x: number; y: number; w: number | null; h: number | null; shot_id: string; object_id: string | null;
  note: string; kind: "pin" | "shot"; status: "open" | "applied" | "dismissed"; created_at: string;
}, hook: ReviewNote["hook"]): ReviewNote => ({
  id: row.id, renderId: row.render_id, hook, frame: row.frame, x: row.x, y: row.y, w: row.w, h: row.h, shotId: row.shot_id,
  objectId: row.object_id, note: row.note, kind: row.kind, status: row.status, createdAt: row.created_at,
});

/**
 * Saves a pin. The server works out which shot and object it is on (the same lookup as /api/hit), so a note can
 * never point at a shot that is not on screen at that frame.
 */
export async function addPinNote(input: { renderId: string; frame: number; x: number; y: number; note: string }): Promise<ActionResult<{ note: ReviewNote }>> {
  try {
    const where = HitQuerySchema.parse({ render: input.renderId, frame: input.frame, x: input.x, y: input.y });
    const note = NoteTextSchema.safeParse(input.note);
    if (!note.success) throw new UserError(note.error.issues[0]?.message ?? "Write what should change.");
    const supabase = await authed();
    const hit = await locateOnRender(supabase, where.render, where.frame, where.x, where.y);
    if (!hit) throw new UserError("That video is not available any more. Reload the page.");
    const { data, error } = await supabase
      .from("revision_notes")
      .insert({ render_id: where.render, frame: where.frame, x: where.x, y: where.y, shot_id: hit.shotId, object_id: hit.object?.id ?? null, note: note.data, kind: "pin" })
      .select(NOTE_COLUMNS)
      .single();
    if (error || !data) throw new Error(`save note failed: ${error?.message}`);
    return { ok: true, note: toNote(data, hit.hook) };
  } catch (e) {
    return fail(e);
  }
}

/** "Remake this shot": a note on the whole shot. Asking twice for the same shot is one note. */
export async function addShotNote(input: { renderId: string; shotId: string }): Promise<ActionResult<{ note: ReviewNote }>> {
  try {
    const renderId = IdSchema.parse(input.renderId);
    const supabase = await authed();
    const at = await shotStartOnRender(supabase, renderId, input.shotId);
    if (!at) throw new UserError("That shot is not in this video any more. Reload the page.");

    // The body is shared by all five hooks, so a remake asked on one hook counts for the others too.
    const existing = await openShotNote(supabase, renderId, input.shotId);
    if (existing) return { ok: true, note: toNote(existing, at.hook) };

    const { data, error } = await supabase
      .from("revision_notes")
      .insert({ render_id: renderId, frame: at.frame, x: 0.5, y: 0.5, shot_id: input.shotId, object_id: null, note: "Remake this shot.", kind: "shot" })
      .select(NOTE_COLUMNS)
      .single();
    if (error || !data) throw new Error(`save note failed: ${error?.message}`);
    return { ok: true, note: toNote(data, at.hook) };
  } catch (e) {
    return fail(e);
  }
}

async function openShotNote(supabase: Client, renderId: string, shotId: string) {
  const { data: render } = await supabase.from("renders").select("project_id, shot_list_version").eq("id", renderId).maybeSingle();
  if (!render) return null;
  const { data: siblings } = await supabase.from("renders").select("id").eq("project_id", render.project_id).eq("shot_list_version", render.shot_list_version);
  const ids = (siblings ?? []).map((r) => r.id);
  const { data } = await supabase
    .from("revision_notes")
    .select(NOTE_COLUMNS)
    .in("render_id", ids)
    .eq("shot_id", shotId)
    .eq("kind", "shot")
    .eq("status", "open")
    .limit(1)
    .maybeSingle();
  return data;
}

export async function deleteNote(noteIdRaw: string): Promise<ActionResult> {
  try {
    const supabase = await authed();
    const { error } = await supabase.from("revision_notes").delete().eq("id", IdSchema.parse(noteIdRaw));
    if (error) throw new Error(`delete note failed: ${error.message}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "Apply N notes": every open note on this version, from all five hooks, goes to one `revise` job. */
export async function applyNotes(projectIdRaw: string, version: number): Promise<ActionResult<{ count: number }>> {
  try {
    const supabase = await authed();
    const project = await projectOrThrow(supabase, projectIdRaw);
    await assertNotBrandProject(project.id);

    const { data: renders } = await supabase.from("renders").select("id").eq("project_id", project.id).eq("shot_list_version", version);
    const { data: notes } = await supabase
      .from("revision_notes")
      .select("id")
      .in("render_id", (renders ?? []).map((r) => r.id))
      .eq("status", "open");
    const ids = (notes ?? []).map((n) => n.id);
    if (ids.length === 0) throw new UserError("There are no notes to apply. Click the picture to add one.");

    const { data: running } = await supabase.from("jobs").select("id").eq("project_id", project.id).eq("type", "revise").in("status", ["queued", "running"]).limit(1);
    if (running?.length) throw new UserError("Your notes are already being applied.");

    await enqueueJob(project.id, "revise", { shot_list_version: version, note_ids: ids });
    revalidatePath(`/app/projects/${project.id}/review`);
    return { ok: true, count: ids.length };
  } catch (e) {
    return fail(e);
  }
}

/** "Approve & render final": the finals of the newest version. Older versions cannot be approved. */
export async function approveAndRender(projectIdRaw: string, version: number, resolution: string): Promise<ActionResult> {
  try {
    const supabase = await authed();
    const project = await projectOrThrow(supabase, projectIdRaw);
    await assertNotBrandProject(project.id);
    const { data: newest } = await supabase.from("shot_lists").select("version").eq("project_id", project.id).order("version", { ascending: false }).limit(1).maybeSingle();
    if (newest && newest.version !== version) throw new UserError(`The final is made from the newest version (v${newest.version}). Open it to approve.`);
    return await renderFinal(project.id, resolution);
  } catch (e) {
    return fail(e);
  }
}
