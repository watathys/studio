import type { ProvenIdea, SuggestedIdea } from "@lore/ai";
import { IDEAS_PER_BATCH, PURPOSES, type ContentKind, type IdeasRequest, type VideoIdea } from "@lore/shared";
import { kindsFor } from "../calendar/kinds";
import type { BrandAi } from "./ai";
import { needsFounderNote } from "./draft-item";
import { BrandError } from "./errors";
import type { Find, FindsStore } from "./finds";
import type { ResearchDeps } from "./script";
import type { IdeaStore } from "./store";

export type IdeasDeps = ResearchDeps & {
  store: IdeaStore;
  ai: BrandAi;
  finds: FindsStore;
  now?: () => Date;
  log?: (message: string, data?: Record<string, unknown>) => void;
};

const lengthFor = (kind: ContentKind) => (kind === "history_story" ? 45 : 40);

/** For what helps but is not needed: when it fails, that is logged and the ideas come without it. */
async function orElse<T>(deps: IdeasDeps, what: string, work: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await work();
  } catch (e: unknown) {
    deps.log?.(what, { error: e instanceof Error ? e.message : String(e) });
    return fallback;
  }
}

/** The ideas with every true story backed by a page. Stories nobody can back up are left out. */
async function backedUp(deps: IdeasDeps, brandName: string, ideas: readonly SuggestedIdea[]): Promise<ProvenIdea[]> {
  const stories = ideas.filter((i) => i.kind === "history_story");
  const prove = () => deps.ai.prove(stories, { search: (queries) => deps.team(brandName).search(queries), readPage: deps.readPage });
  const proven = await orElse(deps, "the true stories could not be looked up, so they are left out", prove, []);
  return ideas.flatMap((idea) => {
    if (idea.kind !== "history_story") return [{ ...idea, sources: [] }];
    return proven[stories.indexOf(idea)] ?? [];
  });
}

const asVideoIdea = ({ kind, pillar, title, idea, plan, look_up, sources }: ProvenIdea): VideoIdea => ({ kind, pillar: pillar - 1, title, idea, notes: { plan, look_up, sources } });

/**
 * Adds a batch of new video ideas to the ones already there. Claude comes up with them, and knows every idea so far, so
 * it repeats none, rejected ones included. It may use what the audience complained about, but does not have to. What
 * the videos are for decides the kinds; what is new comes along as the founder's note, because nothing else can back it up.
 */
export async function addIdeas(deps: IdeasDeps, input: { brandId: string; request?: IdeasRequest | null }): Promise<{ created: number }> {
  const { store, ai, finds } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const brand = await store.loadBrand(input.brandId);
  const brief = await store.loadApprovedBrief(brand.id);
  if (!brief) throw new BrandError("Approve the Brand Brief first. The ideas are written from it.");

  const purpose = input.request?.purpose;
  const news = (purpose && PURPOSES[purpose].asksNews && input.request?.news) || undefined;
  const [before, heard, fromReport] = await Promise.all([
    store.listSuggested(brand.id),
    orElse<Find[]>(deps, "the list of finds could not be read", () => finds.listFinds(brand.id, now), []),
    store.latestNextIdeas(brand.id),
  ]);
  const suggested = await ai.ideas({ brief: brief.body, count: IDEAS_PER_BATCH, kinds: kindsFor(purpose, Boolean(news)), purpose, news, fromReport, existingTitles: before.map((i) => i.title), heard });
  const ideas = (await backedUp(deps, brand.name, suggested)).slice(0, IDEAS_PER_BATCH);
  if (ideas.length === 0) throw new BrandError("No idea was good enough this time. Try again.");

  const firstSlot = (before.at(-1)?.slot ?? -1) + 1;
  const created = await store.insertIdeas(
    brand.id,
    brief.id,
    ideas.map((i, n) => ({ slot: firstSlot + n, idea: asVideoIdea(i), length_s: lengthFor(i.kind), purpose: purpose ?? null, founder_note: news ?? "" })),
  );
  const used = ideas.flatMap((i) => (i.heard === null ? [] : heard[i.heard - 1]?.id ?? []));
  if (used.length > 0) await orElse(deps, "the finds could not be marked as used", () => finds.markFindsUsed(used, now), undefined);
  return { created };
}

export type DecideStore = Pick<IdeaStore, "loadItem" | "transition">;

/** An idea can still be approved or rejected while it waits, and after it was saved for later. */
const UNDECIDED = ["idea", "saved"] as const;

/** "Approve" on an idea: it moves to Video generation, where its script gets written. */
export async function approveIdea(store: DecideStore, itemId: string): Promise<void> {
  const item = (await store.loadItem(itemId))?.item;
  if (!item) throw new BrandError("That idea was not found.");
  if (needsFounderNote(item)) throw new BrandError("Say what happened this week first. This video is only as true as your note.");
  if (!(await store.transition(itemId, UNDECIDED, { status: "scripting", note: null }))) throw new BrandError("That idea was already approved or rejected.");
}

export async function rejectIdea(store: DecideStore, itemId: string): Promise<void> {
  if (!(await store.transition(itemId, UNDECIDED, { status: "skipped", note: null }))) throw new BrandError("That idea was already approved or rejected.");
}

/** "Save for later": it leaves the ideas to decide on and waits in its own list. */
export async function saveIdea(store: DecideStore, itemId: string): Promise<void> {
  if (!(await store.transition(itemId, "idea", { status: "saved", note: null }))) throw new BrandError("That idea was already saved, approved or rejected.");
}

/** Undo of a rejection or of saving for later. `to` is where the idea was before. */
export async function restoreIdea(store: DecideStore, itemId: string, to: (typeof UNDECIDED)[number] = "idea"): Promise<void> {
  if (!(await store.transition(itemId, to === "idea" ? ["skipped", "saved"] : "skipped", { status: to }))) throw new BrandError("That idea has moved on, so this cannot be undone.");
}
