import { PLATFORM_LABELS, type ItemPostStatus } from "@lore/shared";
import type { CalendarPost, CalendarVideo } from "@/lib/brands/calendar";

const STUCK: ReadonlySet<ItemPostStatus> = new Set(["needs_attention", "failed"]);

export const isStuck = (post: CalendarPost): boolean => STUCK.has(post.status);

/** Something went wrong with posting it, and it waits for the founder. */
export const needsYou = (video: CalendarVideo): boolean => video.item.status === "scheduled" && video.posts.some(isStuck);

/** Being posted right now, so it cannot be moved. */
export const isGoingOut = (video: CalendarVideo): boolean => video.posts.some((p) => p.status === "posting");

const names = (posts: readonly CalendarPost[]) => new Intl.ListFormat("en-GB").format(posts.map((p) => PLATFORM_LABELS[p.platform]));

/** Where one video is, in one line. */
export function videoState(video: CalendarVideo): string {
  const { item, posts } = video;
  if (item.status === "finished") return "Needs a day";
  if (item.status === "posted") {
    if (!posts.length) return "Posted by hand";
    return posts.every((p) => p.isRehearsal) ? `Rehearsed for ${names(posts)}` : `Posted on ${names(posts)}`;
  }
  const stuck = posts.filter(isStuck);
  if (stuck.length) return `Could not be posted on ${names(stuck)}`;
  if (isGoingOut(video)) return "Being posted now";
  return posts.length ? `Posts on ${names(posts)}` : "You post it yourself";
}
