import type { BrandItem, ScriptBasis, ScriptStage, TeamWork } from "@lore/shared";
import type { BrandAi } from "./ai";
import { draftItem, type DraftContext } from "./draft-item";
import { BrandError, founderMessage } from "./errors";
import type { ResearchDeps } from "./script";
import type { ScriptStore } from "./store";

export { BrandError, founderMessage } from "./errors";

/** Scripts written at the same time, so approving a few does not mean waiting for them one by one. */
const AT_ONCE = 3;
/** How often to look for ideas approved while others are being written. */
const LOOK_AGAIN_MS = 15_000;
/** Start nothing new after this long, so the last scripts are done before the task's hour is up. */
const TAKE_NEW_FOR_MS = 35 * 60_000;
/** Room in `brand_items.note`. */
const MAX_NOTE = 1000;

export type ScriptDeps = ResearchDeps & {
  store: ScriptStore;
  ai: BrandAi;
  now?: () => Date;
  /** Replaced in tests, so waiting takes no time. */
  sleep?: (ms: number) => Promise<void>;
  log?: (message: string, data?: Record<string, unknown>) => void;
};

export type ScriptsResult = {
  /** Items whose script is now ready to read. */
  made: string[];
  /** Items that went wrong. They wait, with the reason, until the founder tries again. */
  failed: { itemId: string; error: string }[];
  /** Per video written now, what its script rests on. */
  basis: Record<string, ScriptBasis>;
};

/** Called with everything known so far, each time a video moves on or is done. */
export type OnTeamWork = (work: TeamWork) => Promise<void>;

/** Keeps the progress and saves it, one save at a time so an older state never lands on a newer one. */
function trackWork(save: OnTeamWork | undefined, log: ScriptDeps["log"]) {
  let work: TeamWork = { stages: {}, basis: {} };
  let saving: Promise<void> = Promise.resolve();
  const change = (next: TeamWork) => {
    work = next;
    // Only there to look at: a run that costs time and money must not fail because its progress was not saved.
    saving = saving.then(() => save?.(next)).catch((e: unknown) => log?.("could not save progress", { error: e instanceof Error ? e.message : String(e) }));
  };
  return {
    stage: (itemId: string, stage: ScriptStage) => change({ ...work, stages: { ...work.stages, [itemId]: stage } }),
    done: (itemId: string, basis: ScriptBasis | null) => basis && change({ ...work, basis: { ...work.basis, [itemId]: basis } }),
    finish: async () => (await saving, work.basis),
  };
}

/** The brand, its approved brief and what the writer learns from: the same for every video of one run. */
async function openRoom(deps: ScriptDeps, brandId: string, actor: string) {
  const { store, ai, team, readPage, log } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const brand = await store.loadBrand(brandId);
  const brief = await store.loadApprovedBrief(brand.id);
  if (!brief) throw new BrandError("Approve the Brand Brief first. Nothing is written before you have.");
  const [style, past] = await Promise.all([store.styleInfo(brand.style_version_id), store.loadPastResults(brand.id, now)]);
  return { store, ai, team, readPage, brand, brief, style, actor, now, results: past ?? undefined, log };
}

type Outcome = { itemId: string; error: string | null };

/** Writes one script. A failure is kept on the item, where the founder can read it and try again. */
async function writeOne(ctx: DraftContext, item: BrandItem, onBasis: (basis: ScriptBasis | null) => void): Promise<Outcome> {
  try {
    onBasis(await draftItem(ctx, item));
    return { itemId: item.id, error: null };
  } catch (e) {
    const error = founderMessage(e);
    ctx.log?.("could not write a script", { itemId: item.id, error: e instanceof Error ? e.message : String(e), cause: e instanceof Error && e.cause instanceof Error ? e.cause.message : undefined });
    await ctx.store.transition(item.id, "scripting", { note: error.slice(0, MAX_NOTE) }).catch(() => false);
    return { itemId: item.id, error };
  }
}

/**
 * Writes the script of every approved idea that is waiting for one, a few at a time, and leaves each ready to read.
 * Ideas approved while it works are picked up too, so approving five in a row is one run. One failing does not stop
 * the others. After TAKE_NEW_FOR_MS it only finishes what it started; the next run takes the rest.
 */
export async function writeScripts(deps: ScriptDeps, input: { brandId: string; actor: string; onWork?: OnTeamWork }): Promise<ScriptsResult> {
  const { store } = deps;
  const clock = deps.now ?? (() => new Date());
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const room = await openRoom(deps, input.brandId, input.actor);
  const work = trackWork(input.onWork, deps.log);
  const ctx: DraftContext = { ...room, onStage: work.stage };
  const until = clock().getTime() + TAKE_NEW_FOR_MS;

  const started = new Set<string>();
  const running = new Set<Promise<void>>();
  const outcomes: Outcome[] = [];
  for (;;) {
    const waiting = clock().getTime() < until ? (await store.listToWrite(room.brand.id)).filter((i) => !started.has(i.id)) : [];
    for (const item of waiting.slice(0, AT_ONCE - running.size)) {
      started.add(item.id);
      const one: Promise<void> = writeOne(ctx, item, (basis) => work.done(item.id, basis)).then((o) => {
        outcomes.push(o);
        running.delete(one);
      });
      running.add(one);
    }
    if (running.size === 0) break;
    await Promise.race([...running, sleep(LOOK_AGAIN_MS)]);
  }

  return {
    made: outcomes.flatMap((o) => (o.error === null ? [o.itemId] : [])),
    failed: outcomes.flatMap((o) => (o.error === null ? [] : [{ itemId: o.itemId, error: o.error }])),
    basis: await work.finish(),
  };
}

/** Writes a script again, from scratch, from the same brief. For "Write it again" in Video generation. */
export async function rewriteItem(deps: ScriptDeps, input: { brandId: string; itemId: string; actor: string; onWork?: OnTeamWork }): Promise<ScriptsResult> {
  const room = await openRoom(deps, input.brandId, input.actor);
  const [item] = await deps.store.loadItems(room.brand.id, [input.itemId]);
  if (!item || item.status !== "in_review") throw new BrandError("This script is not in Video generation any more.");
  const work = trackWork(input.onWork, deps.log);
  work.done(item.id, await draftItem({ ...room, onStage: work.stage }, item, { rewrite: true }));
  return { made: [item.id], failed: [], basis: await work.finish() };
}
