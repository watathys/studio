import { clipPath, type RenderJobPayload, type RenderJobResult } from "@lore/shared";
import { produceClips, type RenderDeps } from "./produce";
import { buildSession } from "./session";

type ShotPayload = Extract<RenderJobPayload, { kind: "shot" }>;

/**
 * Renders one shot of one hook on its own (for a revision note, or a preview). It lands in the clip cache, and the
 * render row's `path` is the clip. Draft or final size follows the payload's resolution.
 */
export async function runShotJob(payload: ShotPayload, projectId: string, deps: RenderDeps): Promise<RenderJobResult> {
  const { store, ctx } = deps;
  const list = await store.loadShotList(projectId, payload.version);
  const session = buildSession({
    projectId,
    version: payload.version,
    kind: payload.resolution === "540x960" ? "draft" : "final",
    resolution: payload.resolution,
    styleVersionId: payload.style_version_id,
    list,
    hooks: [payload.hook],
  });
  const unit = session.units.find((u) => u.shotId === payload.shot_id);
  if (!unit) throw new Error(`shot ${payload.shot_id} is not in hook ${payload.hook} of shot list v${payload.version}`);

  try {
    await store.setRender(payload.render_id, { status: "running", progress: 0, error: null });
    await store.seedShots(ctx.jobId, projectId, [{ shot_id: unit.shotId, position: 0, clip_key: unit.key }]);
    const made = await produceClips(session, [unit], deps, { label: () => `Rendering shot ${unit.shotId}` });
    await store.setRender(payload.render_id, { status: "succeeded", progress: 100, path: clipPath(unit.key), error: null });
    return { videos: {}, clips: 1, cached: made.cached, silent: true };
  } catch (error) {
    await store.setRender(payload.render_id, { status: "failed", error: (error instanceof Error ? error.message : String(error)).slice(0, 1000) }).catch(() => undefined);
    throw error;
  }
}
