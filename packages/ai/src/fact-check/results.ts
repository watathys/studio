import type { VideoResult, VideoResults } from "@lore/shared";

/** Under this many videos, a pattern is a guess. */
const ENOUGH_VIDEOS = 20;
const MAX_NOTE_CHARS = 300;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

const number = (n: number): string => Math.round(n).toLocaleString("en-US");
const per1000 = (n: number, views: number): string => (views > 0 ? String(Math.round((n / views) * 1000)) : "0");

function line(v: VideoResult, typical: number): string {
  const times = typical > 0 ? v.views / typical : 0;
  return [
    `"${v.title}"`,
    v.topic && `topic: ${v.topic}`,
    `${number(v.views)} views (${times >= 10 ? Math.round(times) : times.toFixed(1)}x typical)`,
    v.daysLive !== undefined && `live ${number(v.daysLive)} days`,
    v.shares !== undefined && `${per1000(v.shares, v.views)} shares per 1,000 views`,
    v.saves !== undefined && `${per1000(v.saves, v.views)} saves per 1,000`,
    v.comments !== undefined && `${number(v.comments)} comments`,
    v.avgWatchS !== undefined && `watched ${v.avgWatchS} s on average`,
    v.lengthS !== undefined && `${v.lengthS} s long`,
    v.skipRate !== undefined && `${Math.round(v.skipRate * 100)}% skipped in the first 3 s`,
    v.note && `note: ${v.note.replace(/\s+/g, " ").trim().slice(0, MAX_NOTE_CHARS)}`,
  ]
    .filter(Boolean)
    .join("; ");
}

/** The results as text, best first, with the sums done: models are bad at them. */
export function resultsText({ channel, videos }: VideoResults): string {
  const typical = median(videos.map((v) => v.views));
  return [
    `Where these come from: ${channel}`,
    `${videos.length} videos. The typical (median) video got ${number(typical)} views.${videos.length < ENOUGH_VIDEOS ? " That is few videos, so treat every pattern as one of a few hints, not proof." : ""}`,
    ...[...videos].sort((a, b) => b.views - a.views).map((v) => `- ${line(v, typical)}`),
  ].join("\n");
}
