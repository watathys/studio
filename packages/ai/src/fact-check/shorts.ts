import type { Said, Short } from "../clients/public-api";

const VIDEO_ID = /^[\w-]{5,20}$/;

/** Names a video on YouTube or Instagram whichever way it is linked, or null for any other link. */
export function videoKey(url: string): string | null {
  try {
    const { hostname, pathname, searchParams } = new URL(url);
    const host = hostname.toLowerCase().replace(/^(www|m)\./, "");
    const [first, second] = pathname.split("/").filter(Boolean);
    const named = (site: string, id: string | null | undefined) => (id && VIDEO_ID.test(id) ? `${site}:${id}` : null);
    if (host === "youtu.be") return named("youtube", first);
    if (host === "youtube.com") return named("youtube", first === "watch" ? searchParams.get("v") : first === "shorts" ? second : null);
    if (host === "instagram.com") return named("instagram", first === "reel" || first === "p" ? second : null);
    return null;
  } catch {
    return null;
  }
}

/**
 * YouTube and X only let us show what their API gives, and not keep it: YouTube's data goes after 30 days, a post on X
 * as soon as its writer deletes it.
 */
export function onlyFromApi(url: string): boolean {
  try {
    return /(^|\.)(youtube\.com|youtu\.be|x\.com|twitter\.com)$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

const saidText = (s: Said): string => `"${s.text}" (${s.date}, ${s.url})`;

/** The videos as text, with the platform's own numbers. No sums: YouTube does not allow any with its data. */
export function shortsText(shorts: readonly Short[]): string {
  return shorts
    .map((s, i) => {
      const facts = [`"${s.title}" by ${s.channel}`, `${s.views.toLocaleString("en-US")} views`, s.lengthS !== null && `${s.lengthS} s long`, `posted ${s.date}`, s.url];
      return [`${i + 1}. ${facts.filter(Boolean).join("; ")}`, ...s.comments.map((c) => `   - comment: ${saidText(c)}`)].join("\n");
    })
    .join("\n");
}

export const postsText = (posts: readonly Said[]): string => posts.map((p) => `- ${saidText(p)}`).join("\n");
