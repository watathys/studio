// What a film reads from the database and writes back.
import fs from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BrandBriefSchema, SITE_CLIPS_BUCKET, ScriptBodySchema, VOICE_BUCKET, WordTimingSchema,
  type Database, type HookLetter, type ShotList, type WhatChanged,
} from "@lore/shared";

type Db = SupabaseClient<Database>;
type Word = { w: string; s: number; e: number };

const MAX_PICTURES = 8;

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

export type FilmBrief = {
  title: string;
  idea: string;
  /** What the video is for: views, a feature... Null for a project outside a brand. */
  purpose: string | null;
  kind: string;
  script: { hook: string; body: string[] };
  client: { name: string; what_it_is: string; who_its_for: string; tone: string; facts: string[] } | null;
};
export type FilmTake = { path: string; words: Word[] };
export type FilmPicture = { path: string; shows: string };
export type FilmMaterial = { brief: FilmBrief; hook: FilmTake; body: FilmTake; pictures: FilmPicture[] };
export type FilmNote = { id: string; renderId: string; video: string | null; frame: number; x: number; y: number; w: number | null; h: number | null; text: string };

export interface FilmStore {
  loadMaterial(projectId: string, hook: HookLetter): Promise<FilmMaterial>;
  /** Copies a voice take or a picture to disk. */
  fetch(bucket: "voice" | "pictures", from: string, to: string): Promise<void>;
  loadNotes(ids: string[]): Promise<FilmNote[]>;
  /** The version as other parts of the app read it. Safe to call again for the same version. */
  saveVersion(projectId: string, version: number, list: ShotList, note: string, changes: WhatChanged | null): Promise<void>;
  /** The finished video of a version. Safe to call again. */
  saveRender(projectId: string, version: number, hook: HookLetter, path: string): Promise<string>;
  markApplied(ids: string[]): Promise<void>;
}

export function supabaseFilmStore(db: Db): FilmStore {
  return {
    async loadMaterial(projectId, hook) {
      const [project, script, hooks, item, takes] = await Promise.all([
        db.from("projects").select("title, idea, format").eq("id", projectId).single(),
        db.from("scripts").select("body").eq("project_id", projectId).not("approved_at", "is", null).order("version", { ascending: false }).limit(1).maybeSingle(),
        db.from("hooks").select("letter, spoken").eq("project_id", projectId),
        db.from("brand_items").select("brand_id, kind, purpose").eq("project_id", projectId).maybeSingle(),
        db.from("voice_takes").select("part, words, audio_path, created_at").eq("project_id", projectId).in("part", ["body", `hook_${hook}`]).order("created_at", { ascending: false }),
      ]);
      for (const [what, r] of Object.entries({ project, script, hooks, item, takes })) if (r.error) fail(`load the ${what}`, r.error);
      if (!script.data) throw new Error("There is no approved script.");
      const spoken = (hooks.data ?? []).find((h) => h.letter === hook)?.spoken;
      if (!spoken) throw new Error(`There is no hook ${hook}.`);

      // The newest body, and the hook that was recorded with it: takes of two voices must never be mixed.
      const body = (takes.data ?? []).find((t) => t.part === "body");
      const run = body ? path.posix.dirname(body.audio_path) : "";
      const opening = (takes.data ?? []).find((t) => t.part !== "body" && path.posix.dirname(t.audio_path) === run);
      if (!body || !opening) throw new Error("The voice has not been recorded yet.");
      const take = (t: typeof body): FilmTake => ({ path: t.audio_path, words: WordTimingSchema.array().min(1).parse(t.words) });

      const brandId = item.data?.brand_id;
      const [client, pictures] = brandId ? await Promise.all([loadClient(db, brandId), loadPictures(db, brandId)]) : [null, []];
      return {
        brief: {
          title: project.data!.title, idea: project.data!.idea, purpose: item.data?.purpose ?? null, kind: item.data?.kind ?? project.data!.format,
          script: { hook: spoken, body: ScriptBodySchema.parse(script.data.body).map((l) => l.line) }, client,
        },
        hook: take(opening), body: take(body), pictures,
      };
    },

    async fetch(bucket, from, to) {
      const { data, error } = await db.storage.from(bucket === "voice" ? VOICE_BUCKET : SITE_CLIPS_BUCKET).download(from);
      if (error || !data) throw new Error(`download ${from}: ${error?.message ?? "empty"}`);
      await fs.writeFile(to, Buffer.from(await data.arrayBuffer()));
    },

    async loadNotes(ids) {
      const { data, error } = await db.from("revision_notes").select("id, render_id, frame, x, y, w, h, note").in("id", ids);
      if (error) fail("load the notes", error);
      const renderIds = [...new Set((data ?? []).map((n) => n.render_id))];
      const renders = await db.from("renders").select("id, path").in("id", renderIds);
      if (renders.error) fail("load the videos of the notes", renders.error);
      const videoOf = new Map((renders.data ?? []).map((r) => [r.id, r.path]));
      return (data ?? []).map((n) => ({ id: n.id, renderId: n.render_id, video: videoOf.get(n.render_id) ?? null, frame: n.frame, x: n.x, y: n.y, w: n.w, h: n.h, text: n.note })).sort((a, b) => a.frame - b.frame);
    },

    async saveVersion(projectId, version, list, note, changes) {
      const row = { project_id: projectId, version, json: list as never, note, changes: changes as never };
      const { error } = await db.from("shot_lists").upsert(row, { onConflict: "project_id,version" });
      if (error) fail("save the version", error);
    },

    async saveRender(projectId, version, hook, file) {
      const old = await db.from("renders").select("id").eq("project_id", projectId).eq("shot_list_version", version).eq("kind", "draft").eq("hook_letter", hook).limit(1).maybeSingle();
      if (old.error) fail("find the video", old.error);
      const done = { status: "succeeded" as const, progress: 100, path: file, error: null };
      if (old.data) {
        const { error } = await db.from("renders").update(done).eq("id", old.data.id);
        if (error) fail("save the video", error);
        return old.data.id;
      }
      const { data, error } = await db.from("renders").insert({ project_id: projectId, shot_list_version: version, kind: "draft", hook_letter: hook, ...done }).select("id").single();
      if (error) fail("save the video", error);
      return data!.id;
    },

    async markApplied(ids) {
      const { error } = await db.from("revision_notes").update({ status: "applied" }).in("id", ids);
      if (error) fail("mark the notes as done", error);
    },
  };
}

async function loadClient(db: Db, brandId: string): Promise<FilmBrief["client"]> {
  const [brand, brief] = await Promise.all([
    db.from("brands").select("name").eq("id", brandId).single(),
    db.from("brand_briefs").select("body").eq("brand_id", brandId).order("version", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (brand.error) fail("load the brand", brand.error);
  if (brief.error) fail("load the brief", brief.error);
  const body = BrandBriefSchema.safeParse(brief.data?.body).data;
  return { name: brand.data!.name, what_it_is: body?.what_it_is ?? "", who_its_for: body?.who_its_for ?? "", tone: body?.tone ?? "", facts: (body?.facts ?? []).map((f) => f.fact) };
}

/** Pictures of the client's website, the newest first (the ones just made for this video). A nicety: without them the product's screen is drawn plainly. */
async function loadPictures(db: Db, brandId: string): Promise<FilmPicture[]> {
  const { data } = await db.from("site_clips").select("poster_path, description").eq("brand_id", brandId).is("removed_at", null).order("created_at", { ascending: false }).limit(MAX_PICTURES);
  return (data ?? []).flatMap((c) => (c.poster_path ? [{ path: c.poster_path, shows: c.description }] : []));
}

