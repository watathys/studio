// When everything in a spec ad happens. The picture, the effects and the song all read these times, so a press is heard
// when it is seen. Nothing here draws: the app and the worker load it too.
import type { AdElement, AdLook, AdMoment, Timeline } from "@lore/shared";
import { LEAD_S, Stage, cardUnder, type Timed } from "./stage";
import { typingSeconds } from "./typing";

/** What the first moment shows is already there in the first picture: that one is the cover of the video. */
const HEAD_START_S = 0.8;

export const timedMoments = (timeline: Timeline): Timed[] =>
  timeline.shots.map(({ shot, a, b, index }) => {
    if (!shot.ad) throw new Error(`shot ${shot.id} of a spec ad has no moment`);
    return { moment: shot.ad, start: index === 0 ? -HEAD_START_S : a / timeline.fps, end: b / timeline.fps };
  });

export type SoundName = "whoosh" | "deep" | "pop" | "tick" | "key" | "tap" | "rise" | "logo";
/** `loud`: 1 as it is, less for what should hardly be noticed. */
export type SoundCue = { at: number; what: SoundName; loud: number };

const MOST_POPS = 4;
const POPS_APART_S = 0.11;
const MOST_KEYS = 9;
const area = (e: AdElement) => e.w * e.h;

/** How much changes on the way into a moment, in screens: a card that opens, a camera that flies. */
function bigness(before: AdMoment, now: AdMoment): number {
  const grown = now.elements.flatMap((e) => {
    const was = before.elements.find((b) => b.id === e.id) ?? before.elements.find((b) => b.id === e.from);
    return was ? [Math.abs(area(e) - area(was)) / (1080 * 1920) + Math.hypot(e.x - was.x, e.y - was.y) / 1920] : [];
  });
  const [c, d] = [now.camera, before.camera];
  const flown = Math.abs((c?.zoom ?? 1) - (d?.zoom ?? 1)) + Math.hypot((c?.x ?? 540) - (d?.x ?? 540), (c?.y ?? 960) - (d?.y ?? 960)) / 1920 + (Math.abs((c?.tiltX ?? 0) - (d?.tiltX ?? 0)) + Math.abs((c?.tiltY ?? 0) - (d?.tiltY ?? 0))) / 60;
  return Math.max(0, ...grown) + flown;
}

/** Everything that can be heard, in seconds from the start of the video. */
export function cuesOf(timed: readonly Timed[], look: Pick<AdLook, "feel" | "music">): SoundCue[] {
  const stage = new Stage(timed, look);
  return timed.flatMap(({ moment, start, end }, i): SoundCue[] => {
    const before = timed[i - 1]?.moment;
    const last = i === timed.length - 1;
    const typed = moment.elements.flatMap((e): SoundCue[] => {
      if (e.kind !== "text" || e.move !== "type" || i === 0 || before?.elements.some((b) => b.id === e.id && b.kind === "text" && b.text === e.text)) return [];
      const from = stage.entersAt(i, e.id);
      const whole = typingSeconds(e.text, end - from);
      const keys = Math.min(MOST_KEYS, Math.ceil(e.text.length / 2.5));
      return Array.from({ length: keys }, (_, k) => ({ at: from + ((k + 0.3 * Math.sin(k * 5)) / keys) * whole + 0.02, what: "key" as const, loud: 0.7 + 0.3 * Math.abs(Math.sin(k * 3.7)) }));
    });
    const press: SoundCue[] = moment.tap ? [{ at: end - LEAD_S - 0.02, what: "tap", loud: 1 }] : [];
    if (!before) return press;
    const size = bigness(before, moment);
    const move: SoundCue[] = last ? [{ at: start, what: "logo", loud: 1 }] : size > 0.85 ? [{ at: start, what: "deep", loud: 0.9 }, { at: start, what: "whoosh", loud: 1 }] : size > 0.16 ? [{ at: start, what: "whoosh", loud: 0.55 + 0.4 * Math.min(1, size) }] : [];
    const fresh = moment.elements.filter((e) => e.kind !== "text" && !e.from && !before.elements.some((b) => b.id === e.id) && !(e.kind === "icon" && cardUnder(moment, e.id)));
    const comeIn = fresh.map((e) => stage.entersAt(i, e.id) + 0.06).sort((a, b) => a - b);
    const heard = comeIn.reduce<number[]>((all, at) => (all.length && at - all.at(-1)! < POPS_APART_S ? all : [...all, at]), []);
    const pops = last ? [] : heard.slice(0, MOST_POPS).map((at, n): SoundCue => ({ at, what: "pop", loud: 0.85 - n * 0.1 }));
    return [...move, ...pops, ...typed, ...press];
  }).filter((c) => c.at >= 0).sort((a, b) => a.at - b.at);
}
