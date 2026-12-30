// What would look wrong in an ad, found without drawing it. A designer that works in numbers cannot see that a word runs
// off the screen or stands on another one, so it is told.
import type { AdElement, AdLook, AdMoment } from "@lore/shared";
import { faceOf, textWidth } from "./fonts";
import { ICONS } from "./icons";
import { gradient, lookOf, mix } from "./motion";
import { cardUnder } from "./stage";
import { typingSeconds } from "./typing";

const SECONDS = { min: 10, max: 28 };
const MOMENTS = { min: 6, max: 16 };
const EDGE = { left: 36, right: 1044, top: 110, bottom: 1730 };
const SMALLEST_TEXT = 30;
const LINE_HEIGHT = 1.1;
/** How far apart in lightness letters and what they stand on must be, of 1. */
const CONTRAST = 0.3;
const SEE_THROUGH = 0.5;
/** Someone who has never seen the ad reads this fast, after a first look. */
const READING = { start: 0.35, word: 0.16 };
/** Lines may touch by this much of the smaller one. */
const TOUCHING = 0.12;

type TextElement = Extract<AdElement, { kind: "text" }>;
type Rect = { left: number; right: number; top: number; bottom: number };
const plain = (text: string) => text.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

/** The part of an element that has letters in it, and whether they fit its box. */
function ink(el: TextElement, look: AdLook): { rect: Rect; fits: boolean } {
  const face = faceOf(el, look);
  const text = el.caps ? el.text.toUpperCase() : el.text;
  const wide = (words: readonly string[]) => textWidth(words.join(" "), el.size, face);
  const lines = text.split("\n").flatMap((line) =>
    line.split(" ").reduce<string[][]>((all, w) => {
      const last = all.at(-1);
      return last && wide([...last, w]) <= el.w ? [...all.slice(0, -1), [...last, w]] : [...all, [w]];
    }, []),
  );
  const width = Math.max(...lines.map(wide));
  const height = lines.length * el.size * LINE_HEIGHT;
  const left = el.align === "left" ? el.x - el.w / 2 : el.align === "right" ? el.x + el.w / 2 - width : el.x - width / 2;
  return { rect: { left, right: left + width, top: el.y - height / 2, bottom: el.y + height / 2 }, fits: width <= el.w * 1.02 && height <= el.h * 1.08 };
}

const overlap = (a: Rect, b: Rect): number => {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  const area = (r: Rect) => (r.right - r.left) * (r.bottom - r.top);
  return w <= 0 || h <= 0 ? 0 : (w * h) / Math.min(area(a), area(b));
};

const shade = (paint: Parameters<typeof gradient>[0]) => { const g = gradient(paint); return { light: (g.from[0] + g.to[0]) / 2, solid: (g.from[3] + g.to[3]) / 2 }; };
/** How light the thing is that an element stands on. Null for a picture or an object: that can be anything. */
function behind(moment: AdMoment, el: AdElement): number | null {
  const card = cardUnder(moment, el.id);
  if (card?.kind === "image" || card?.kind === "solid") return null;
  if (el.kind === "text" && el.pin && moment.elements.some((e) => e.kind === "solid" && Math.abs(e.y - el.y) < ((e.scale ?? 1) * e.h + el.h) / 2)) return null;
  if (card?.kind === "box") {
    const { light, solid } = shade(card.fill);
    if (solid >= SEE_THROUGH) return light;
    return behind({ ...moment, elements: moment.elements.filter((e) => e.id !== card.id) }, el);
  }
  const p = Math.min(1, Math.max(0, el.y / 1920));
  return mix(shade(moment.bg[0]).light, shade(moment.bg[1]).light, p);
}

function textProblems(moment: AdMoment, look: AdLook): string[] {
  const camera = moment.camera ?? { zoom: 1, x: 540, y: 960 };
  const seen = moment.elements.filter((e): e is TextElement => e.kind === "text" && (e.opacity ?? 1) > 0.3).map((el) => ({ el, ...ink(el, look) }));
  const inView = (r: Rect) => 540 + (r.right - camera.x) * camera.zoom > 0 && 540 + (r.left - camera.x) * camera.zoom < 1080 && 960 + (r.bottom - camera.y) * camera.zoom > 0 && 960 + (r.top - camera.y) * camera.zoom < 1920;
  const onScreen = ({ left, right, top, bottom }: Rect, pinned = false): boolean => pinned ? left >= EDGE.left && right <= EDGE.right && top >= EDGE.top && bottom <= EDGE.bottom :
    540 + (left - camera.x) * camera.zoom >= EDGE.left && 540 + (right - camera.x) * camera.zoom <= EDGE.right && 960 + (top - camera.y) * camera.zoom >= EDGE.top && 960 + (bottom - camera.y) * camera.zoom <= EDGE.bottom;
  return seen.flatMap(({ el, rect, fits }, i) => {
    const under = behind(moment, el);
    const card = cardUnder(moment, el.id);
    const said = `"${el.text.slice(0, 40)}"`;
    return [
      ...(fits ? [] : [`${said} does not fit its ${el.w} by ${el.h} box at size ${el.size}: make the letters smaller or the box larger.`]),
      ...(onScreen(rect, el.pin) || !inView(rect) || (!el.pin && camera.zoom > 1.15) ? [] : [`${said} runs off the screen. Letters stay between x ${EDGE.left} and ${EDGE.right} and y ${EDGE.top} and ${EDGE.bottom}.`]),
      ...(el.size * (el.pin ? 1 : camera.zoom) < SMALLEST_TEXT ? [`${said} is too small to read on a phone. Use at least ${SMALLEST_TEXT}, or leave it out.`] : []),
      ...(under !== null && Math.abs(under - shade(el.color).light) < CONTRAST ? [`${said} can hardly be read: its colour is too close to what is behind it.`] : []),
      ...(card && (rect.left < card.x - card.w / 2 || rect.right > card.x + card.w / 2) ? [`${said} is wider than "${card.id}", which it lies on.`] : []),
      ...seen.slice(i + 1).flatMap((other) => (overlap(rect, other.rect) > TOUCHING ? [`${said} and "${other.el.text.slice(0, 40)}" stand on top of each other.`] : [])),
    ];
  });
}

function momentProblems(moment: AdMoment, before: AdMoment | undefined, look: AdLook): string[] {
  const ids = moment.elements.map((e) => e.id);
  const had = new Map(before?.elements.map((e) => [e.id, e]));
  const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
  const stays = moment.elements.some((e) => (e.kind !== "text" && had.get(e.id)?.kind === e.kind) || (e.from && had.has(e.from)));
  return [
    ...twice.map((id) => `Two elements are called "${id}".`),
    ...moment.elements.flatMap((e) => [
      ...(e.kind === "icon" && !(e.name in ICONS) ? [`There is no icon "${e.name}".`] : []),
      ...(e.from && !had.has(e.from) && !had.has(e.id) ? [`"${e.id}" comes from "${e.from}", which is not in the moment before.`] : []),
    ]),
    ...(moment.melt && (!had.has(moment.melt) || ids.includes(moment.melt)) ? [`It melts out of "${moment.melt}", which has to be in the moment before and not in this one.`] : []),
    ...(moment.melt && had.has(moment.melt) && !moment.elements.some((e) => e.from === moment.melt) ? [`It melts out of "${moment.melt}", but nothing in it comes "from" that.`] : []),
    ...(moment.tap && !ids.includes(moment.tap) ? [`It taps "${moment.tap}", which is not in it.`] : []),
    ...(before && !stays ? ["Nothing of the moment before is left, so this is a cut. Keep a shape with the same id, or let one come \"from\" it."] : []),
    ...textProblems(moment, look),
  ];
}

/** Longer than this without anything new and the ad stands still, however much the camera sways. In seconds. */
const QUIET = { most: 1.25, atTheEnd: 2.6 };
/** Something has to keep happening: what comes in later, what is typed, what is pressed. */
function quietProblems(moments: readonly AdMoment[], beatS: number): string[] {
  return moments.flatMap((m, i) => {
    const long = m.beats * beatS;
    const typed = m.elements.flatMap((e) => (e.kind === "text" && e.move === "type" ? Array.from({ length: 6 }, (_, k) => (e.wait ?? 0) * beatS + (k / 5) * typingSeconds(e.text, long - (e.wait ?? 0) * beatS)) : []));
    const times = [0, long, ...m.elements.flatMap((e) => (e.wait ? [Math.min(long, e.wait * beatS)] : [])), ...typed, ...(m.tap ? [long - 0.4] : [])].sort((a, b) => a - b);
    const longest = Math.max(...times.slice(1).map((t, k) => t - times[k]!));
    const most = i === moments.length - 1 ? QUIET.atTheEnd : QUIET.most;
    return longest > most ? [`Moment ${i + 1}: nothing new happens for ${longest.toFixed(1)} s, at most ${most} s is allowed. Let things come in one by one with "wait", or make it shorter.`] : [];
  });
}

/** Words that stand by themselves are few, and never next to the product: the pictures do the telling. */
const FREE = { words: 14, inOne: 5 };
const MOST_WORDS = 14;
/** All of it together, on the product too. Words that stay from one moment to the next count once. */
const WHOLE_AD = { words: 40, withoutWords: 2 };
/** Larger than this and it is a thing to look at, not a dot or an icon that goes with the words. In square pixels. */
const A_THING = 90_000;
const STRAIGHT = { tilt: 12, roll: 4 };
const wordsIn = (el: TextElement): number => plain(el.text).split(" ").length;
const seenWords = (moment: AdMoment): TextElement[] => moment.elements.filter((e): e is TextElement => e.kind === "text" && (e.opacity ?? 1) > 0.3);
/** Not on a card, a picture, a ring or anything else of the product. */
const standsFree = (moment: AdMoment, el: TextElement): boolean => !moment.elements.some((e) => e.kind !== "text" && e.id !== el.id && Math.abs(el.x - e.x) < e.w / 2 && Math.abs(el.y - e.y) < e.h / 2);
const freeWords = (moment: AdMoment): TextElement[] => seenWords(moment).filter((el) => standsFree(moment, el));

function wordProblems(moments: readonly AdMoment[], beatS: number): string[] {
  const before = moments.slice(0, -1);
  const lines = [...new Map(before.flatMap(freeWords).map((el) => [plain(el.text), el])).values()];
  const count = lines.reduce((n, el) => n + wordsIn(el), 0);
  const long = (el: TextElement) => before.reduce((n, m) => n + (freeWords(m).some((e) => plain(e.text) === plain(el.text)) ? (m.beats - (m.elements.find((e) => e.id === el.id)?.wait ?? 0)) * beatS : 0), 0);
  const all = [...new Set(before.flatMap(seenWords).map((el) => plain(el.text)))].reduce((n, text) => n + text.split(" ").length, 0);
  const silent = before.filter((m) => seenWords(m).length === 0).length;
  return [
    ...(all > WHOLE_AD.words ? [`${all} words are on the screen before the last moment, at most ${WHOLE_AD.words} may be. Turn a card with text into something to look at: what lights up, piles up, is counted or falls into place. Shorten the others.`] : []),
    ...(silent < WHOLE_AD.withoutWords ? [`${silent} moments have no words in them, at least ${WHOLE_AD.withoutWords} do. Let shapes of the product tell that part.`] : []),
    ...(count > FREE.words ? [`${count} words stand by themselves before the last moment, at most ${FREE.words} may. Leave lines out and show the product doing it.`] : []),
    ...lines.flatMap((el) => {
      const needed = READING.start + READING.word * wordsIn(el);
      return [
        ...(wordsIn(el) > FREE.inOne ? [`"${el.text}" is ${wordsIn(el)} words, at most ${FREE.inOne} may stand by themselves.`] : []),
        ...(long(el) < needed ? [`"${el.text}" is gone after ${long(el).toFixed(1)} s, reading it takes ${needed.toFixed(1)} s. Give it more beats.`] : []),
      ];
    }),
    ...before.flatMap((m, i) => {
      const free = freeWords(m);
      const thing = m.elements.find((e) => e.kind !== "text" && (e.opacity ?? 1) > 0.3 && e.w * e.h > A_THING);
      const shown = seenWords(m).reduce((n, el) => n + wordsIn(el), 0);
      const { tiltX = 0, tiltY = 0, roll = 0 } = m.camera ?? {};
      const tilted = Math.max(Math.abs(tiltX), Math.abs(tiltY)) > STRAIGHT.tilt || Math.abs(roll) > STRAIGHT.roll;
      return [
        ...(free.length && thing ? [`Moment ${i + 1}: "${free[0]!.text}" stands next to "${thing.id}". Words stand alone on an empty screen, or they are on the product. Take one of the two out.`] : []),
        ...(shown > MOST_WORDS ? [`Moment ${i + 1} has ${shown} words in it, at most ${MOST_WORDS}. Show less of the screen, larger.`] : []),
        ...(tilted && seenWords(m).some((el) => !el.pin) ? [`Moment ${i + 1}: words are seen crooked. With words in it the camera tilts at most ${STRAIGHT.tilt} and rolls at most ${STRAIGHT.roll}.`] : []),
      ];
    }),
  ];
}

/** An ad that only slides from card to card is a slide show. */
const MELTS = 2;
const meltProblems = (moments: readonly AdMoment[]): string[] => {
  const n = moments.filter((m) => m.melt).length;
  return n < MELTS ? [`${n} moments melt in, at least ${MELTS} do: everything goes into one point of light and the next thing opens out of it.`] : [];
};

/** Every colour of a moment that is not grey: which one, and what has it. */
const STRONG = 0.055;
const strongIn = (moment: AdMoment): number[] =>
  [...moment.bg, ...moment.elements.flatMap((e) => (e.kind === "solid" ? e.parts.map((p) => p.color) : e.kind === "image" ? [] : e.kind === "box" ? [e.fill] : [e.color]))]
    .flatMap((paint) => (typeof paint === "string" ? [paint] : [paint.from, paint.to]))
    .map((hex) => lookOf(hex)).filter((c) => c.strength > STRONG).map((c) => c.hue);
const SAME_HUE = 38;
const COLORED_SETS = 2;
/** The company's strongest, and what its real buttons are painted in. */
const MOST_COLORS = 3;
/** Few colours, the company's own, on black, white and grey are what makes it look expensive. */
function paletteProblems(moments: readonly AdMoment[]): string[] {
  const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  const hues = moments.flatMap(strongIn).reduce<number[]>((all, h) => (all.some((x) => apart(x, h) < SAME_HUE) ? all : [...all, h]), []);
  const colored = moments.filter((m) => lookOf(m.bg[0]).strength > STRONG).length;
  return [
    ...(hues.length > MOST_COLORS ? [`It uses ${hues.length} different colours. At most ${MOST_COLORS} may be. The buttons and cards of the product keep their real colour: take the colour out of what is around them, and make that black, white, grey or the company's strongest colour.`] : []),
    ...(colored > COLORED_SETS ? [`${colored} backgrounds are in colour. At most ${COLORED_SETS} may be, the others are black, white or grey.`] : []),
  ];
}

/** Lighter than this is a light background, of 1. */
const LIGHT = 0.5;
/** How much of the ad may be the other way round than the company's own pages. */
const OTHER_WAY = 0.3;
/** A light product has a light ad: someone who opens the site after the ad has to feel they are in the same place. */
function themeProblems(moments: readonly AdMoment[], theme: "light" | "dark"): string[] {
  const other = moments.map((m) => ((shade(m.bg[0]).light + shade(m.bg[1]).light) / 2 > LIGHT) !== (theme === "light"));
  const beats = (of: readonly AdMoment[]) => of.reduce((n, m) => n + m.beats, 0);
  const share = beats(moments.filter((_, i) => other[i])) / Math.max(1, beats(moments));
  return [
    ...(other.at(-1) ? [`The company's pages are ${theme}, so the last moment has a ${theme} background too.`] : []),
    ...(share > OTHER_WAY ? [`The company's pages are ${theme}, but ${Math.round(share * 100)}% of the ad is not. At most ${OTHER_WAY * 100}% may be the other way round.`] : []),
  ];
}

/** Everything that is wrong with an ad. `script` is there for an ad we design: what it has to say, and how. */
export function adProblems({ look, moments }: { look: AdLook; moments: readonly AdMoment[] }, script?: { address: string; theme?: "light" | "dark" }): string[] {
  const beatS = 60 / look.music.bpm;
  const seconds = moments.reduce((n, m) => n + m.beats, 0) * beatS;
  const last = moments.at(-1);
  const says = (text: string) => last?.elements.some((e) => e.kind === "text" && plain(e.text).includes(plain(text)));
  return [
    ...(moments.length < MOMENTS.min || moments.length > MOMENTS.max ? [`An ad has ${MOMENTS.min} to ${MOMENTS.max} moments, this one has ${moments.length}.`] : []),
    ...(seconds < SECONDS.min || seconds > SECONDS.max ? [`The ad takes ${seconds.toFixed(1)} s. Keep it between ${SECONDS.min} and ${SECONDS.max} s.`] : []),
    ...paletteProblems(moments),
    ...(script?.theme ? themeProblems(moments, script.theme) : []),
    ...(script ? quietProblems(moments, beatS) : []),
    ...(script && !says(script.address) ? [`The last moment does not show the address ${script.address}.`] : []),
    ...(script && !says(look.name) ? [`The last moment does not show the name ${look.name}.`] : []),
    ...(script ? [...wordProblems(moments, beatS), ...meltProblems(moments)] : []),
    ...moments.flatMap((m, i) => momentProblems(m, moments[i - 1], look).map((p) => `Moment ${i + 1}: ${p}`)),
  ];
}
