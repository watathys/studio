import type { ContentKind, Purpose } from "@lore/shared";

/** The kinds that fit when nobody said what the videos are for. */
const ANY_PURPOSE: readonly ContentKind[] = ["history_story", "howto", "explainer"];

/**
 * The kinds that do each job. Only an explainer has the client's website in it, so this also decides which videos can
 * ever need it filmed.
 */
const FOR_PURPOSE: Readonly<Record<Purpose, readonly ContentKind[]>> = {
  new_customers: ["howto", "explainer", "history_story"],
  views: ["history_story", "howto"],
  ad: ["explainer", "howto"],
  spec_ad: ["explainer"],
  launch: ["explainer", "build_in_public"],
  how_it_works: ["explainer"],
  whats_new: ["explainer", "build_in_public"],
};

/** The kinds of video to choose from. The founder only speaks in one when they told us something to say. */
export function kindsFor(purpose: Purpose | undefined, hasNews: boolean): ContentKind[] {
  const kinds = purpose ? FOR_PURPOSE[purpose] : ANY_PURPOSE;
  return kinds.filter((k) => k !== "build_in_public" || hasNews);
}
