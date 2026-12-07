// Three sample ShotLists made from YOUR catalog, so every style can be drawn without a planner run. They are valid
// by the structural rules the planner is held to (gapless timing, hooks exactly 3 s, a different place / camera move /
// framing from one shot to the next, no more than 30 % close shots), and between them they use every set, character,
// prop and crowd you listed, so a component that crashes or draws nothing shows up in the check.
import {
  FPS, HEIGHT, WIDTH, hookPart, validateShotList, HOOK_LETTERS,
  type CaptionWord, type CastMember, type Framing, type HookLetter, type Shot, type ShotList, type StyleCatalog,
} from "@lore/shared";

export interface SampleShotList {
  id: "story" | "how-to" | "crowd-and-props";
  title: string;
  shotList: ShotList;
}

/** The rules a sample must pass. The planner-quality rules (pace, hook shape, dense frames...) are for real planner output. */
export const STRUCTURAL_RULES = new Set<string>([
  "unknown-id", "duplicate-shot-id", "part-empty", "timing-gap", "timing-overlap", "shot-too-long", "hook-length",
  "same-set", "same-camera-move", "same-framing", "close-framing-share", "first-caption",
]);

/** Problems a ShotList has against this catalog, restricted to the structural rules. */
export function structuralProblems(list: ShotList, catalog: StyleCatalog): string[] {
  return validateShotList(list, { catalog }).filter((e) => STRUCTURAL_RULES.has(e.rule)).map((e) => e.message);
}

export interface SampleInput {
  catalog: StyleCatalog;
  /** Prop ids a character may hold, and ones that stand on the ground. Without them the samples use neither. */
  heldProps?: string[];
  worldProps?: string[];
}

interface Spec {
  id: SampleShotList["id"];
  title: string;
  /** Where in the catalog this sample starts, so the three together reach everything. */
  offset: number;
  framings: Framing[];
  seconds: number[];
  crowd: boolean;
  props: boolean;
  hookLines: Record<HookLetter, string>;
  bodyLine: string;
}

const HOOK_SECONDS = 1.5;
const HOOK_FRAMES = Math.round(HOOK_SECONDS * 2 * FPS);

const SPECS: Spec[] = [
  {
    id: "story", title: "Story", offset: 0, crowd: false, props: false,
    framings: ["wide", "medium", "wide", "medium", "close", "wide", "medium", "wide"],
    seconds: [2.5, 2, 3, 2, 2.5, 2.5, 2, 3],
    hookLines: {
      A: "Nobody planned this place, and it never closes.",
      B: "Why does everyone end up here at night?",
      C: "One small room changed the whole street.",
      D: "Everyone said it would never last.",
      E: "The secret is hiding in plain sight.",
    },
    bodyLine: "It started with one lamp in one window. People came for the light and stayed for each other. Years later the whole street still glows, and nobody remembers who lit it first.",
  },
  {
    id: "how-to", title: "How-to", offset: 3, crowd: false, props: true,
    framings: ["wide", "medium", "close", "medium", "wide", "medium", "wide"],
    seconds: [2.5, 2.5, 2, 2.5, 3, 2, 2.5],
    hookLines: {
      A: "Here is the easiest way to do it right.",
      B: "Most people get the first step wrong.",
      C: "You only need three things to start.",
      D: "Stop doing it the hard way.",
      E: "This takes about a minute.",
    },
    bodyLine: "First, set everything out where you can reach it. Second, take your time with the middle, because that is where it goes wrong. Last, step back and look before you call it done.",
  },
  {
    id: "crowd-and-props", title: "Crowd and props", offset: 7, crowd: true, props: true,
    framings: ["wide", "medium", "insert", "medium", "wide"],
    seconds: [3, 2.5, 2, 2.5, 3],
    hookLines: {
      A: "Look closely at who is in the background.",
      B: "There is a lot going on in this room.",
      C: "Count the people before you read on.",
      D: "Every object here has a reason.",
      E: "Spot the one thing out of place.",
    },
    bodyLine: "Busy rooms are made of small things. A crowd that keeps moving, a prop that sits right where the eye lands, and a light that tells you what time it is.",
  },
];

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Spreads a sentence over `dur` seconds, one word each, a little longer for longer words. The first word starts at 0. */
function speak(text: string, dur: number, part?: CaptionWord["part"]): CaptionWord[] {
  const words = text.split(/\s+/).filter(Boolean);
  const weights = words.map((w) => 0.6 + w.replace(/[^a-z0-9]/gi, "").length * 0.12);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = 0;
  return words.map((w, i) => {
    const d = (weights[i]! / total) * dur;
    const word: CaptionWord = { w, s: r3(t), e: r3(t + d * 0.88), ...(part ? { part } : {}) };
    t += d;
    return word;
  });
}

/** First entry from `from` onwards (wrapping) that is not in `avoid`; `from` itself when everything is avoided. */
function pickNot<T>(list: T[], from: number, avoid: T[]): T {
  for (let k = 0; k < list.length; k++) {
    const item = list[(from + k) % list.length]!;
    if (!avoid.includes(item)) return item;
  }
  return list[from % list.length]!;
}

export function sampleShotLists(input: SampleInput): SampleShotList[] {
  const { catalog } = input;
  const ids = (list: { id: string }[]) => list.map((e) => e.id);
  const sets = ids(catalog.sets);
  const moves = ids(catalog.cameraMoves);
  const lights = ids(catalog.lights);
  const chars = ids(catalog.characters);
  const poses = ids(catalog.poses);
  const faces = ids(catalog.faces);
  const crowds = ids(catalog.crowds);
  const held = input.heldProps ?? [];
  const world = input.worldProps ?? [];
  if (!sets.length || !moves.length || !lights.length || !chars.length || !poses.length || !faces.length) {
    throw new Error("the catalog needs at least a set, a light, a character, a pose, a face and a camera move to make samples");
  }
  return SPECS.map((spec) => ({ id: spec.id, title: spec.title, shotList: build(spec) }));

  function build(spec: Spec): ShotList {
    let n = spec.offset;
    // Each kind of thing walks its own list, so none is skipped by the pattern of the others.
    let crowdN = spec.offset;
    let worldN = spec.offset;
    let heldN = spec.offset;
    const shots: Shot[] = [];
    // Every hook ends on the same set and move, and the body opens on a different one: hook -> body is a cut like any other.
    const lastSet = sets[(spec.offset + 1) % sets.length]!;
    const lastMove = moves[(spec.offset + 1) % moves.length]!;

    const cast = (framing: Framing, k: number): CastMember[] => {
      if (framing === "insert" && world.length) return [];
      const main: CastMember = { char: chars[k % chars.length]!, pose: poses[k % poses.length]!, face: faces[(k * 5) % faces.length]!, at: [0, 0.3] };
      if (held.length && (framing === "medium" || framing === "close") && k % 2 === 0) {
        main.holds = held[heldN++ % held.length]!;
        main.pose = poses.includes("present") ? "present" : main.pose;
      }
      if (framing === "wide" && chars.length > 1) {
        return [
          { ...main, at: [-1.1, 0.2] },
          { char: chars[(k + 1) % chars.length]!, pose: poses[(k + 3) % poses.length]!, face: faces[(k * 3 + 1) % faces.length]!, at: [1.1, -0.2] },
        ];
      }
      return [framing === "close" ? { ...main, at: [0, 0.8] } : main];
    };

    const make = (part: Shot["part"], id: string, start: number, dur: number, framing: Framing, set: string, move: string, k: number, extra: Partial<Shot> = {}): Shot => {
      const f: Framing = framing === "insert" && !world.length ? "close" : framing;
      const props = spec.props && world.length && (f === "insert" ? true : f !== "close" && k % 2 === 0)
        ? [{ id: world[worldN++ % world.length]!, at: (f === "insert" ? [0, 0.6] : [worldN % 2 ? -2.4 : 2.4, 1]) as [number, number] }]
        : undefined;
      const crowd = spec.crowd && crowds.length && f === "wide" ? crowds[crowdN++ % crowds.length] : undefined;
      return {
        id, part, start: r3(start), end: r3(start + dur), set, light: lights[k % lights.length]!,
        cast: cast(f, k), ...(crowd ? { crowd } : {}), ...(props ? { props } : {}),
        camera: { move, framing: f, intensity: 0.5 }, ...extra,
      };
    };

    const captions: CaptionWord[] = [];
    for (const letter of HOOK_LETTERS) {
      const part = hookPart(letter);
      const k = n++;
      const firstSet = pickNot(sets, k, [lastSet]);
      const firstMove = pickNot(moves, k, [lastMove]);
      shots.push(make(part, `${letter}1`, 0, HOOK_SECONDS, "wide", firstSet, firstMove, k));
      shots.push(make(part, `${letter}2`, HOOK_SECONDS, HOOK_SECONDS, "medium", lastSet, lastMove, n++));
      captions.push(...speak(spec.hookLines[letter], HOOK_SECONDS * 2 - 0.25, part));
    }

    let t = 0;
    let prevSet = lastSet;
    let prevMove = lastMove;
    spec.framings.forEach((framing, i) => {
      const dur = spec.seconds[i % spec.seconds.length]!;
      const k = n++;
      const set = pickNot(sets, k, [prevSet]);
      const move = pickNot(moves, k, [prevMove]);
      const extra: Partial<Shot> = {};
      if (i === 0) extra.text = [{ kind: "title", words: spec.title.toUpperCase() }];
      if (i === 2 && framing !== "insert") extra.text = [{ kind: "sign", words: `Sample ${spec.title.toLowerCase()}` }];
      if (i === 1) extra.text = [{ kind: "label", words: "Hello" }];
      shots.push(make("body", `b${i + 1}`, t, dur, framing, set, move, k, extra));
      t += dur;
      prevSet = set;
      prevMove = move;
    });
    captions.push(...speak(spec.bodyLine, t - 0.3));

    const hookLength = Object.fromEntries(HOOK_LETTERS.map((l) => [l, HOOK_FRAMES])) as Record<HookLetter, number>;
    return {
      fps: FPS, width: WIDTH, height: HEIGHT, hookLength, bodyStart: HOOK_FRAMES,
      shots, captions, music: { trackId: "sample-loop", gainDb: -14 }, sfx: [],
    };
  }
}
