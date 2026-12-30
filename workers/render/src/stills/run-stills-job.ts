import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { STILLS_MANIFEST, stillsFolder, ShotListSchema, type ShotList, type StillsManifest } from "@lore/shared";
import { footagePaths } from "../render/footage";
import { planSheets, stillTargets, type StillTarget } from "./plan-stills";
import { renderStillFiles } from "./render-stills";
import { buildContactSheet } from "./sheets";

export type ClaimedStills = { renderId: string; projectId: string; version: number };

/** Everything the stills job reads and writes. Tests use a fake. */
export interface StillsStore {
  /** Takes the oldest queued `still` render (marks it running), or returns null when there is none. */
  claimNext(): Promise<ClaimedStills | null>;
  loadShotList(projectId: string, version: number): Promise<unknown>;
  /** An address to read each clip of a website from. */
  signFootage(paths: string[]): Promise<Record<string, string>>;
  upload(path: string, body: Buffer | string, contentType: string): Promise<void>;
  setProgress(renderId: string, percent: number): Promise<void>;
  finish(renderId: string, outcome: { status: "succeeded"; path: string } | { status: "failed"; error: string }): Promise<void>;
}

export type StillsJobDeps = {
  store: StillsStore;
  /** Renders the targets to jpg files. Default: Remotion. */
  render?: (list: ShotList, targets: StillTarget[], dir: string, onProgress: (p: number) => void, footageUrls?: Record<string, string>) => Promise<Map<string, string>>;
};

/**
 * The worker's 'stills' job: render one half-size still per shot of a saved ShotList, tile them into contact
 * sheets, and upload stills + sheets + manifest to `renders/<project>/stills/v<version>/`. The render row's
 * `path` is that folder. Returns false when nothing was queued.
 */
export async function runNextStillsJob(deps: StillsJobDeps): Promise<boolean> {
  const claimed = await deps.store.claimNext();
  if (!claimed) return false;
  await runStillsJob(claimed, deps);
  return true;
}

/** Runs one already-claimed stills job (the generic job loop claims it from the `jobs` table). Throws when it fails. */
export async function runStillsJob(claimed: ClaimedStills, deps: StillsJobDeps): Promise<void> {
  const { store } = deps;
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "stills-"));
  try {
    const list = ShotListSchema.parse(await store.loadShotList(claimed.projectId, claimed.version));
    const targets = stillTargets(list);
    const footageUrls = await store.signFootage(footagePaths(list));
    let last = -1;
    const files = await (deps.render ?? renderStillFiles)(list, targets, dir, (p) => {
      // Progress is a nicety: report every ~10 %, never fail the job over it.
      if (p - last >= 10 || p === 100) {
        last = p;
        void store.setProgress(claimed.renderId, Math.min(95, p)).catch(() => undefined);
      }
    }, footageUrls);

    const pages = planSheets(targets);
    const manifest: StillsManifest = { pages };
    const folder = stillsFolder(claimed.projectId, claimed.version);

    for (const page of pages) {
      const sheet = path.join(dir, page.file);
      await buildContactSheet(page.tiles.map((t) => files.get(t.shot_id)!), page.columns, sheet);
      await store.upload(`${folder}/${page.file}`, await fs.readFile(sheet), "image/jpeg");
    }
    for (const t of targets) await store.upload(`${folder}/${t.shotId}.jpg`, await fs.readFile(files.get(t.shotId)!), "image/jpeg");
    // The manifest goes last: its presence means the folder is complete.
    await store.upload(`${folder}/${STILLS_MANIFEST}`, JSON.stringify(manifest), "application/json");
    await store.finish(claimed.renderId, { status: "succeeded", path: folder });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await store.finish(claimed.renderId, { status: "failed", error: message.slice(0, 1000) }).catch(() => undefined);
    throw error;
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
