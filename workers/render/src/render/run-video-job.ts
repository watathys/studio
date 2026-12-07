import { HOOK_LETTERS, type HookLetter, type RenderJobPayload, type RenderJobResult } from "@lore/shared";
import { assembleVideo } from "./assemble";
import { produceClips, type RenderDeps } from "./produce";
import { buildSession, type Session } from "./session";

type VideoPayload = Extract<RenderJobPayload, { kind: "draft" | "final" }>;

/** Hooks of a payload, in A..E order. */
export const hooksOf = (renders: VideoPayload["renders"]): HookLetter[] => HOOK_LETTERS.filter((l) => renders[l]);

export async function sessionFor(payload: VideoPayload, projectId: string, deps: RenderDeps): Promise<Session> {
  const list = await deps.store.loadShotList(projectId, payload.version);
  return buildSession({
    projectId,
    version: payload.version,
    kind: payload.kind,
    resolution: payload.resolution,
    styleVersionId: payload.style_version_id,
    list,
    hooks: hooksOf(payload.renders),
  });
}

/**
 * A draft or final render: every shot as its own clip (cached ones are not drawn again), then one video per hook
 * made by joining the clips and putting that hook's mix on. The `renders` row of each hook follows along.
 */
export async function runVideoJob(payload: VideoPayload, projectId: string, deps: RenderDeps): Promise<RenderJobResult> {
  const { store, ctx } = deps;
  const session = await sessionFor(payload, projectId, deps);
  const renderOf = (hook: HookLetter) => payload.renders[hook]!;
  const setAll = (patch: Parameters<typeof store.setRender>[1]) => Promise.all(session.hooks.map((h) => store.setRender(renderOf(h), patch)));

  try {
    await setAll({ status: "running", progress: 0, error: null });
    await store.seedShots(ctx.jobId, projectId, session.units.map((u) => ({ shot_id: u.shotId, position: u.index, clip_key: u.key })));

    const label = (done: number, total: number) => `Rendering ${session.kind}: shot ${Math.min(done + 1, total)} of ${total}`;
    const made = await produceClips(session, session.units, deps, { label });
    await store.touchClips(session.units.map((u) => u.key)).catch(() => undefined);

    const videos: RenderJobResult["videos"] = {};
    let silent = false;
    let joined = 0;
    for (const hook of session.hooks) {
      ctx.progress({ label: `Joining ${session.kind}: video ${joined + 1} of ${session.hooks.length}`, done: session.units.length, total: session.units.length });
      const out = await assembleVideo(session, hook, deps);
      videos[hook] = out.path;
      silent ||= out.silent;
      joined++;
      await store.setRender(renderOf(hook), { status: "succeeded", progress: 100, path: out.path, error: null });
    }
    return { videos, clips: session.units.length, cached: made.cached, silent };
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).slice(0, 1000);
    await setAll({ status: "failed", error: message }).catch(() => undefined);
    throw error;
  }
}
