// Where the camera and the pointer are while a clip of a website plays. Pure: seconds of the clip in, numbers out, so a
// clip that runs on through several shots never jumps at a cut.
import type { FilmEvent, Footage } from "@lore/shared";

type Box = readonly [number, number, number, number];
/** What the card shows: a point on the page in its middle, and how many page pixels fit in its height. */
export type Look = { cx: number; cy: number; shown: number };
type Key = { from: number; to: number; look: Look };

/** The recorder waits this long between finding something and pressing it (see site-film/recorder.ts). */
const PRESS_AFTER_S = 0.7;
const TRAVEL_S = 0.8;
/** How long the camera stays close after a press, before it shows what changed. */
const STAY_S = 0.9;
const CLOSEST = 480;
const ROOM = 3.2;
/** After scrolling to a heading: the heading near the top, and what is under it large enough to read. */
const READING = 720;
const HEADING_ROOM = 110;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
/** Slow, fast, slow. */
const ease = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const part = (t: number, from: number, to: number) => ease(clamp((t - from) / Math.max(1e-6, to - from), 0, 1));
const middle = ([x, y, w, h]: Box) => ({ x: x + w / 2, y: y + h / 2 });
const boxed = (events: readonly FilmEvent[], kinds: readonly FilmEvent["at"][]) => events.flatMap((e) => (e.box && kinds.includes(e.at) ? [{ at: e.at, s: e.ms / 1000, box: e.box as Box }] : []));

/** Where the pointer goes: beside the words that are typed, not on them. */
const target = (at: FilmEvent["at"], [x, y, w, h]: Box) => (at === "type" ? { x: x + w * 0.92, y: y + h * 0.7 } : middle([x, y, w, h]));

/** The whole height of the page, on the side where something is about to happen. */
const wide = (f: Footage, x: number): Look => ({ cx: x, cy: f.height / 2, shown: f.height });

function keysOf(f: Footage): { first: Look; keys: Key[] } {
  const events = boxed(f.events, ["click", "point", "type", "scroll"]);
  const x = events[0] ? middle(events[0].box).x : f.width / 2;
  const keys = events.flatMap((e, i): Key[] => {
    const at = middle(e.box);
    const near: Look = { cx: at.x, cy: at.y, shown: clamp(Math.max(e.box[3] * ROOM, e.box[2] * 1.25), CLOSEST, f.height) };
    const arrive = { from: e.s - TRAVEL_S / 2, to: e.s + TRAVEL_S / 2, look: e.at === "scroll" ? { cx: at.x, cy: e.box[1] - HEADING_ROOM + READING / 2, shown: READING } : near };
    const back = e.s + PRESS_AFTER_S + STAY_S;
    const next = events[i + 1]?.s ?? Infinity;
    // Pressing something changes the page: step back to show it, unless the next thing is already coming.
    return e.at === "click" && next - TRAVEL_S / 2 > back + TRAVEL_S ? [arrive, { from: back, to: back + TRAVEL_S, look: wide(f, at.x) }] : [arrive];
  });
  return { first: wide(f, x), keys };
}

/** What the card shows at `t` seconds of the clip. `aspect` is the card's width over its height. Never past the page's edge. */
export function lookAt(f: Footage, t: number, aspect: number): Look {
  const { first, keys } = keysOf(f);
  const now = keys.reduce<Look>((l, k) => {
    const p = part(t, k.from, k.to);
    return { cx: mix(l.cx, k.look.cx, p), cy: mix(l.cy, k.look.cy, p), shown: mix(l.shown, k.look.shown, p) };
  }, first);
  const shown = Math.min(now.shown, f.height, f.width / aspect);
  const [halfW, halfH] = [(shown * aspect) / 2, shown / 2];
  return { cx: clamp(now.cx, halfW, f.width - halfW), cy: clamp(now.cy, halfH, f.height - halfH), shown };
}

export type Pointer = { x: number; y: number; /** 0 to 1 while a press spreads, else null. */ press: number | null };

/** Our own pointer, going to what is pressed. Null when nothing is pressed or pointed at in this clip. */
export function pointerAt(f: Footage, t: number): Pointer | null {
  const stops = boxed(f.events, ["click", "point", "type"]);
  if (!stops.length) return null;
  const start = target(stops[0]!.at, stops[0]!.box);
  const from = { x: clamp(start.x + 260, 0, f.width), y: clamp(start.y + 220, 0, f.height) };
  const at = stops.reduce((p, s) => {
    const to = target(s.at, s.box);
    const move = part(t, s.s - 0.1, s.s + PRESS_AFTER_S - 0.05);
    return { x: mix(p.x, to.x, move), y: mix(p.y, to.y, move) };
  }, from);
  const press = stops.filter((s) => s.at !== "point").map((s) => (t - s.s - PRESS_AFTER_S) / 0.55).find((p) => p >= 0 && p < 1);
  return { ...at, press: press ?? null };
}

/** Seconds into the clip at `frame` of a shot. The last picture stays when the clip is over. */
export const clipTime = (f: Footage, frame: number, fps: number): number => Math.min(f.from + (frame / fps) * f.rate, Math.max(0, f.seconds - 1 / fps));

export type Card = { left: number; top: number; width: number; height: number };
const CARD_X = 40;
const CARD_TOP = 0.085;
/** Two lines of captions above their middle, and some air. */
const CAPTION_ROOM = 0.105;
const CAPTION_Y = 0.704;

/** The card sits above the captions, wherever a note may have moved them. */
export function cardFor(size: { width: number; height: number }, captionY = CAPTION_Y): Card {
  const top = Math.round(size.height * CARD_TOP);
  const bottom = Math.round(size.height * (Math.min(captionY, CAPTION_Y) - CAPTION_ROOM));
  return { left: CARD_X, top, width: size.width - 2 * CARD_X, height: bottom - top };
}
