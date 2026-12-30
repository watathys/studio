import { FPS, type FilmEvent, type Footage, type ShotList, type SiteClip } from "@lore/shared";
import { partWords } from "../revise/context";
import { lineSpans } from "../revise/script-locate";

/** When a line of the script is on screen, in seconds from the start of the body. */
export type LineWindow = { start: number; end: number };
/** A clip shown while the lines `first` to `last` (from 0) are spoken. */
export type Piece = { first: number; last: number; clip: Pick<SiteClip, "id" | "video_path" | "width" | "height" | "seconds" | "events"> };

const RATE = { min: 0.75, max: 2.2 };
const MAX_EVENTS = 60;
const ms = (n: number) => Math.round(n * 1000) / 1000;

/** When each line is spoken; each runs until the next one starts. Null when the voice does not match the script. */
export function lineWindows(list: ShotList, lines: readonly { line: string }[]): LineWindow[] | null {
  const words = partWords(list, "body");
  const spans = lineSpans([...lines]);
  if (!lines.length || words.length !== (spans.at(-1)?.last ?? -1) + 1) return null;
  const end = list.shots.filter((s) => s.part === "body").reduce((latest, s) => Math.max(latest, s.end), 0);
  const starts = spans.map((s, i) => (i === 0 ? 0 : words[s.first]!.s));
  return starts.map((start, i) => ({ start, end: starts[i + 1] ?? end }));
}

/**
 * Lays clips over the shots of the lines they belong to. The shots stay as planned (their scene is still behind the
 * clip), so every editing rule that passed still holds, and a clip can be taken off one shot again.
 */
export function layFootage(list: ShotList, windows: readonly LineWindow[], pieces: readonly Piece[]): { list: ShotList; shots: number; laid: Piece[] } {
  const footage = new Map<string, Footage>();
  const body = list.shots.filter((s) => s.part === "body").sort((a, b) => a.start - b.start);
  const laid: Piece[] = [];
  let lastShot: { id: string; index: number } | null = null;

  for (const piece of [...pieces].sort((a, b) => a.first - b.first)) {
    const [from, to] = [windows[piece.first]?.start, windows[piece.last]?.end];
    if (from === undefined || to === undefined) continue;
    const mine = body.flatMap((shot, index) => {
      const overlap = Math.min(to, shot.end) - Math.max(from, shot.start);
      return overlap >= (shot.end - shot.start) / 2 && !footage.has(shot.id) ? [{ shot, index }] : [];
    });
    if (!mine.length) continue;
    const { clip } = piece;
    const length = mine.reduce((sum, { shot }) => sum + shot.end - shot.start, 0);
    const rate = ms(Math.min(RATE.max, Math.max(RATE.min, clip.seconds / length)));
    // Straight after another clip the card stays up and only what is in it changes.
    const follows: boolean = lastShot !== null && mine[0]!.index === lastShot.index + 1;
    if (follows) footage.set(lastShot!.id, { ...footage.get(lastShot!.id)!, leaves: false });
    mine.forEach(({ shot }, i) => {
      footage.set(shot.id, {
        clip: clip.id, path: clip.video_path, width: clip.width, height: clip.height, seconds: clip.seconds,
        from: ms(Math.min((shot.start - mine[0]!.shot.start) * rate, Math.max(0, clip.seconds - 1 / FPS))),
        rate, enters: i === 0 && !follows, leaves: i === mine.length - 1,
        events: [...clip.events].slice(0, MAX_EVENTS) as FilmEvent[],
      });
    });
    const end = mine.at(-1)!;
    lastShot = { id: end.shot.id, index: end.index };
    laid.push(piece);
  }
  return {
    list: { ...list, shots: list.shots.map((s) => (footage.has(s.id) ? { ...s, footage: footage.get(s.id)! } : s)) },
    shots: footage.size,
    laid,
  };
}
