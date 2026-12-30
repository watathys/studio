import { PLATFORM_LABELS, ScheduleSchema, type Brand, type Platform, type PostOptions, type Schedule } from "@lore/shared";
import { zonedInstant } from "../calendar/time";
import { BrandError } from "./errors";

export interface ScheduleStore {
  loadBrand(brandId: string): Promise<Brand>;
  /** The platforms the brand has a working account on. */
  connectedPlatforms(brandId: string): Promise<Platform[]>;
  /** False when the video is not finished, is being posted right now, or is already out. */
  schedule(itemId: string, when: Date, posts: { platform: Platform; options: PostOptions }[]): Promise<boolean>;
  unschedule(itemId: string): Promise<boolean>;
  /** Marks a scheduled video posted, only when no platform is set to post it for the founder. */
  markPosted(itemId: string, at: Date): Promise<boolean>;
}

/** A date and time typed a moment ago is still "now". */
const GRACE_MS = 60_000;

function checkTiktok({ platform, options }: Schedule["posts"][number]): void {
  if (platform !== "tiktok") return;
  if (!options.privacy) throw new BrandError("Choose who can see the video on TikTok.");
  if (options.paid_partnership && options.privacy === "SELF_ONLY") throw new BrandError("TikTok does not allow a paid partnership that only you can see. Choose another audience.");
}

/** Puts a finished video on a day, and says where it goes. Picking the day is the founder's go-ahead to post it. */
export async function scheduleVideo(store: ScheduleStore, input: { brandId: string; itemId: string; schedule: Schedule }, now = new Date()): Promise<{ when: Date }> {
  const parsed = ScheduleSchema.safeParse(input.schedule);
  if (!parsed.success) throw new BrandError("Pick a day and a time.");
  const { date, time, posts } = parsed.data;
  const brand = await store.loadBrand(input.brandId);
  const when = zonedInstant(date, time, brand.timezone);
  if (when.getTime() < now.getTime() - GRACE_MS) throw new BrandError("That time has passed. Pick a later one, or post it now.");
  return put(store, input.itemId, brand.id, when, posts);
}

/** "Post now": the next pass, a few minutes away at most, posts it. */
export async function postNow(store: ScheduleStore, input: { brandId: string; itemId: string; posts: Schedule["posts"] }, now = new Date()): Promise<{ when: Date }> {
  if (input.posts.length === 0) throw new BrandError("Choose at least one place to post it.");
  return put(store, input.itemId, input.brandId, now, input.posts);
}

async function put(store: ScheduleStore, itemId: string, brandId: string, when: Date, posts: Schedule["posts"]): Promise<{ when: Date }> {
  posts.forEach(checkTiktok);
  const connected = new Set(await store.connectedPlatforms(brandId));
  const missing = posts.find((p) => !connected.has(p.platform));
  if (missing) throw new BrandError(`${PLATFORM_LABELS[missing.platform]} is not connected. Connect it first, or leave it out.`);
  if (!(await store.schedule(itemId, when, posts))) throw new BrandError("This video cannot be moved now: it is being posted, or is already out.");
  return { when };
}

export async function unscheduleVideo(store: ScheduleStore, itemId: string): Promise<void> {
  if (!(await store.unschedule(itemId))) throw new BrandError("This video cannot be taken off now: it is being posted, or is already out.");
}

/** For a video the founder posts by hand. */
export async function markPosted(store: ScheduleStore, itemId: string, now = new Date()): Promise<void> {
  if (!(await store.markPosted(itemId, now))) throw new BrandError("This one is set to post on its own, or is already marked as posted.");
}
