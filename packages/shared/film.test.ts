import { describe, expect, it } from "vitest";
import { buildTimeline, captionsFor, filmLookOf, filmShotList, filmStyles, RenderJobPayloadSchema, sentenceShots, tidyShots, type FilmWord } from "./index";

const word = (w: string, s: number, e: number, p = ""): FilmWord => ({ w, s, e, p });
const WORDS = [word("Dad", -0.05, 0.4), word("wept", 0.5, 1.1, "."), word("Then", 1.4, 1.8), word("laughed", 1.9, 2.8, "!")];
const SHOTS = [
  { id: "Old Diary", start: 0, end: 0.6, what: "He opens it" },
  { id: "Old Diary", start: 0.6, end: 1.3, what: "He cries" },
  { id: "dog", start: 1.3, end: 3, what: "The dog sits down" },
];

describe("film looks", () => {
  it("builds a video in the style that was picked for it", () => {
    for (const slug of ["impasto", "watercolor", "retro-anime", "style-short"]) expect(filmLookOf(slug)).toBe(slug);
  });
  it("never puts another style in the place of one it cannot build", () => {
    expect(filmLookOf("lantern-pro")).toBeNull();
    expect(filmLookOf(null)).toBeNull();
  });
  it("offers only styles that films are built in", () => {
    expect(filmStyles([{ slug: "impasto" }, { slug: "lantern-pro" }, { slug: "style-short" }])).toEqual([{ slug: "impasto" }, { slug: "style-short" }]);
  });
});

describe("tidyShots", () => {
  it("gives every shot its own id and joins the edges", () => {
    const tidy = tidyShots(SHOTS.map((s) => ({ ...s, end: s.end - 0.03 })), 3)!;
    expect(tidy.map((s) => s.id)).toEqual(["01-old-diary", "02-old-diary", "03-dog"]);
    expect(tidy.map((s) => s.end)).toEqual([0.6, 1.3, 3]);
  });
  it("refuses lists with a hole, the wrong length or no shape", () => {
    expect(tidyShots([SHOTS[0], SHOTS[2]], 3)).toBeNull();
    expect(tidyShots(SHOTS, 9)).toBeNull();
    expect(tidyShots({ shots: SHOTS }, 3)).toBeNull();
    expect(tidyShots([], 3)).toBeNull();
  });
});

describe("sentenceShots", () => {
  it("makes one shot per sentence, covering the whole film", () => {
    expect(sentenceShots(WORDS, 3)).toEqual([
      { id: "01-line", start: 0, end: 1.4, what: "Dad wept." },
      { id: "02-line", start: 1.4, end: 3, what: "Then laughed!" },
    ]);
  });
});

describe("filmShotList", () => {
  const list = filmShotList({ look: "style-short", hook: "C", seconds: 3, shots: tidyShots(SHOTS, 3)!, words: WORDS, hookWords: 2 });

  it("ends the hook at a cut and plays back as one unbroken film", () => {
    const tl = buildTimeline(list, "C");
    expect(tl.hookFrames).toBe(39);
    expect(tl.totalFrames).toBe(90);
    expect(tl.shots.map((s) => [s.shot.id, s.a, s.b])).toEqual([["01-old-diary", 0, 18], ["02-old-diary", 18, 39], ["03-dog", 39, 90]]);
  });
  it("keeps the captions on the voice", () => {
    const captions = captionsFor(list, "C");
    expect(captions.map((c) => c.w)).toEqual(["Dad", "wept.", "Then", "laughed!"]);
    expect(captions[2]!.s).toBeCloseTo(1.4);
  });
  it("says what it is, and what is in each shot", () => {
    expect(list.film).toEqual({ look: "style-short", hook: "C" });
    expect(list.shots[2]!.what).toBe("The dog sits down");
  });
  it("holds for a film of a single shot", () => {
    const one = filmShotList({ look: "style-short", hook: "A", seconds: 3, shots: [{ id: "01-all", start: 0, end: 3, what: "All of it" }], words: WORDS, hookWords: 2 });
    expect(buildTimeline(one, "A").totalFrames).toBe(90);
  });
});

it("lets a render job carry film work, before there is a version to point a render at", () => {
  const job = RenderJobPayloadSchema.parse({ kind: "draft", version: 5, renders: {}, film: { do: "build", look: "style-short", hook: "A" } });
  expect(job).toMatchObject({ film: { do: "build" } });
});
