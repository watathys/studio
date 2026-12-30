import { RESULT_LIMITS, type VideoResult } from "@lore/shared";
import { BrandError } from "./errors";

type Field = keyof VideoResult;

/** What people call these columns, without capitals, spaces or signs. The first match in a header row wins. */
const COLUMN_NAMES: Record<Field, readonly string[]> = {
  title: ["title", "video", "videotitle", "name"],
  topic: ["topic", "category", "subject"],
  daysLive: ["dayslive", "days", "age"],
  lengthS: ["length", "lengths", "duration", "durations"],
  views: ["views", "plays", "viewcount"],
  likes: ["likes"],
  comments: ["comments", "commentcount"],
  shares: ["shares", "sends"],
  saves: ["saves", "saved"],
  avgWatchS: ["avgwatch", "avgwatchs", "averagewatchtime", "avgwatchtime", "watchtime"],
  skipRate: ["skiprate", "skipped", "skip"],
  note: ["note", "notes", "caption"],
};
const TEXT_LIMITS: Partial<Record<Field, number>> = { title: RESULT_LIMITS.title, topic: RESULT_LIMITS.topic, note: RESULT_LIMITS.note };
const FIELDS = Object.keys(COLUMN_NAMES) as Field[];

const plain = (header: string): string => header.toLowerCase().replace(/[^a-z]/g, "");

const isQuoted = (raw: string): boolean => raw.length > 1 && raw.startsWith('"') && raw.endsWith('"');

/** Splits comma- or tab-separated text into cells. A cell in quotes may hold commas, line breaks and doubled quotes. */
function cells(text: string): string[][] {
  const comma = !text.split("\n", 1)[0]!.includes("\t");
  const cell = comma ? /("(?:[^"]|"")*"(?=[,\n]|$)|[^,\n]*)(,|\n|$)/g : /("(?:[^"]|"")*"(?=[\t\n]|$)|[^\t\n]*)(\t|\n|$)/g;
  const rows: string[][] = [[]];
  for (const [, raw = "", end = ""] of text.matchAll(cell)) {
    rows.at(-1)!.push(isQuoted(raw) ? raw.slice(1, -1).replaceAll('""', '"').trim() : raw.trim());
    if (end === "") break;
    if (end === "\n") rows.push([]);
  }
  return rows.filter((r) => r.some(Boolean));
}

/** "2,115,281" and "36.3%" as numbers. Undefined when there is no number. */
function toNumber(raw: string): number | undefined {
  const text = raw.replace(/[,\s]/g, "");
  if (!/^\d+(\.\d+)?%?$/.test(text)) return undefined;
  return text.endsWith("%") ? Number((Number(text.slice(0, -1)) / 100).toFixed(4)) : Number(text);
}

function value(field: Field, raw: string): string | number | undefined {
  const limit = TEXT_LIMITS[field];
  // A cut can split an emoji in two, and half of one cannot be stored.
  if (limit !== undefined) return raw.slice(0, limit).replace(/[\uD800-\uDBFF]$/, "").trim() || undefined;
  const n = toNumber(raw);
  if (field !== "skipRate" || n === undefined) return n;
  // A rate written as 36.3 means 36.3%.
  const rate = n > 1 ? n / 100 : n;
  return rate <= 1 ? rate : undefined;
}

/** The newest ones when the file says how old they are, else the first ones in it. */
const newest = (videos: readonly VideoResult[]): VideoResult[] => [...videos].sort((a, b) => (a.daysLive ?? 0) - (b.daysLive ?? 0)).slice(0, RESULT_LIMITS.videos);

/** Reads the results of earlier videos from a CSV file or rows copied out of a sheet. Needs a title and views column. */
export function parseResultsCsv(text: string): { videos: VideoResult[]; skipped: number } {
  const [header, ...rows] = cells(text.replace(/^\uFEFF/, "").replaceAll("\0", "").replace(/\r\n?/g, "\n"));
  if (!header) throw new BrandError("That file is empty.");
  const names = header.map(plain);
  const columns = FIELDS.map((field) => ({ field, at: names.findIndex((n) => COLUMN_NAMES[field].includes(n)) })).filter((c) => c.at >= 0);
  if (!["title", "views"].every((f) => columns.some((c) => c.field === f))) {
    throw new BrandError("The first row needs a column called Title and one called Views.");
  }
  const videos = rows.map((row) => Object.fromEntries(columns.flatMap(({ field, at }) => {
    const v = value(field, row[at] ?? "");
    return v === undefined ? [] : [[field, v]];
  })) as Partial<VideoResult>);
  const good = videos.filter((v): v is VideoResult => v.title !== undefined && v.views !== undefined);
  return { videos: good.length > RESULT_LIMITS.videos ? newest(good) : good, skipped: videos.length - good.length };
}
