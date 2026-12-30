import { buildTimeline, COMPOSED_TRACK, FPS, ShotListSchema, type AdElement, type AdLook, type AdMoment, type AdPart } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { EXAMPLE_LOOK, EXAMPLE_MOMENTS } from "../../../ai/src/spec-ad/example";
import { BOOKENDS_LOOK, BOOKENDS_MOMENTS } from "../../../ai/src/spec-ad/example-bookends";
import { clipPlan, videoFrames } from "../clips";
import { adProblems, AD_TOOLS, cuesOf, momentsOf, planSpecAd, timedMoments } from "../spec-ad/build";
import { blendParts, asDrawn } from "../spec-ad/parts";
import { runsOf, Stage } from "../spec-ad/stage";

const SCRIPT = { address: "junbi.study" };
const LIGHT_AD = { look: BOOKENDS_LOOK, moments: BOOKENDS_MOMENTS };
const list = planSpecAd(EXAMPLE_LOOK, EXAMPLE_MOMENTS);
const look: AdLook = { ...EXAMPLE_LOOK, name: "Ringo", music: { mood: "bounce", bpm: 120, key: 0 } };
const part = (id: string, over: Partial<AdPart> = {}): AdPart => ({ id, shape: "block", at: [0, 0, 0], size: [100, 100, 40], color: "#ffffff", ...over });
const solid = (id: string, parts: AdPart[], over: object = {}): AdElement => ({ kind: "solid", id, x: 540, y: 900, w: 400, h: 400, parts, ...over });
const box = (id: string, over: object = {}): AdElement => ({ kind: "box", id, x: 540, y: 900, w: 400, h: 400, fill: "#112233", radius: 20, ...over });
const text = (id: string, words: string, over: object = {}): AdElement => ({ kind: "text", id, x: 540, y: 400, w: 940, h: 180, text: words, size: 100, color: "#111111", ...over });
const moment = (elements: AdElement[], over: Partial<AdMoment> = {}): AdMoment => ({ beats: 4, bg: ["#ffffff", "#ffffff"], elements, ...over });
const timed = (...moments: AdMoment[]) => moments.map((m, i) => ({ moment: m, start: i * 2, end: i * 2 + 2 }));
const stageOf = (...moments: AdMoment[]) => new Stage(timed(...moments), look);
const drawn = (stage: Stage, id: string, t: number) => stage.at(t).find((d) => d.el.id === id)!;

describe("an ad on its song", () => {
  it("is a shot list like any other, with a song of its own", () => {
    expect(ShotListSchema.safeParse(list).error?.issues).toBeUndefined();
    expect(list.music.trackId).toBe(COMPOSED_TRACK);
    expect(momentsOf(list).map((m) => m.moment)).toEqual(EXAMPLE_MOMENTS);
  });
  it("goes to the next moment on a beat every time, with no gaps", () => {
    const starts = buildTimeline(list, "A").shots.map((s) => s.a);
    const beats = EXAMPLE_MOMENTS.reduce<number[]>((all, m) => [...all, all.at(-1)! + m.beats], [0]);
    starts.forEach((frame, i) => expect(Math.abs(frame - (beats[i]! * 60 * FPS) / EXAMPLE_LOOK.music.bpm)).toBeLessThanOrEqual(0.5));
  });
  it("is drawn at 60 pictures a second, in clips without a gap", () => {
    const clips = clipPlan(list, "A", { packVersion: "v1", resolution: "540x960" });
    expect(videoFrames(list, "A")).toBe(buildTimeline(list, "A").totalFrames * 2);
    expect(clips.at(-1)!.to + 1).toBe(videoFrames(list, "A"));
    clips.slice(1).forEach((c, i) => expect(c.from).toBe(clips[i]!.to + 1));
  });
  it("lets a press be heard when it is seen", () => {
    const all = timed(moment([box("go")], { tap: "go" }), moment([box("go", { w: 900 })]), moment([box("go")]));
    const tap = cuesOf(all, look).find((c) => c.what === "tap")!;
    expect(new Stage(all, look).press(0, tap.at)).toBeGreaterThan(0.8);
  });
  it("draws every clip again when anything in the take changes, and none when nothing does", () => {
    const keys = (l: typeof list) => clipPlan(l, "A", { packVersion: "v1", resolution: "540x960" }).map((c) => c.key);
    expect(keys(planSpecAd(EXAMPLE_LOOK, EXAMPLE_MOMENTS))).toEqual(keys(list));
    const changed = keys(planSpecAd({ ...EXAMPLE_LOOK, feel: "snappy" }, EXAMPLE_MOMENTS));
    expect(changed.filter((k, i) => k === keys(list)[i])).toEqual([]);
  });
});

describe("one take", () => {
  it("moves what stays, without a jump", () => {
    const stage = stageOf(moment([box("card", { y: 300 })]), moment([box("card", { y: 1500, w: 900 })]));
    const ys = Array.from({ length: 121 }, (_, i) => drawn(stage, "card", 1.5 + i / 60).y);
    expect(ys[0]).toBeCloseTo(300, 0);
    expect(ys.at(-1)).toBeGreaterThan(1470);
    expect(ys.at(-1)).toBeLessThan(1501);
    expect(Math.max(...ys.slice(1).map((y, i) => Math.abs(y - ys[i]!)))).toBeLessThan(220);
  });
  it("lets a new thing grow out of another", () => {
    const stage = stageOf(moment([box("button", { x: 200, y: 1500, w: 200, h: 90 })]), moment([box("card", { from: "button" })]));
    expect(drawn(stage, "card", 1.92).x).toBeLessThan(260);
    const there = drawn(stage, "card", 3.99);
    expect(Math.abs(there.x - 540)).toBeLessThan(2);
    expect(Math.abs(there.w - 400)).toBeLessThan(2);
  });
  it("takes along what lies on a card, tilted as the card is", () => {
    const stage = stageOf(moment([box("card", { rotate: 90 }), text("label", "Hi", { x: 640, y: 900, w: 100, h: 60 })]));
    const label = drawn(stage, "label", 1.5);
    expect(label.rotate).toBe(90);
    expect([label.x, label.y]).toEqual([expect.closeTo(540, 3), expect.closeTo(1000, 3)]);
  });
  it("opens a new background as a circle when a fade would go through grey", () => {
    const to = (color: string) => stageOf(moment([box("a")], { bg: ["#1bd2a7", "#1bd2a7"] }), moment([box("a")], { bg: [color, color] })).background(2.1).origin;
    // Under the shape that stays, wherever the camera has it by then.
    expect(Math.hypot(to("#9132e8")!.x - 540, to("#9132e8")!.y - 900)).toBeLessThan(40);
    expect(to("#2bdcb4")).toBeNull();
  });
  it("turns the pieces of an object into those of the next, and swaps the rest", () => {
    const half = blendParts(asDrawn([part("body"), part("line")]), [part("body", { size: [300, 100, 40] }), part("door")], 0.5);
    expect(half.map((p) => [p.id, p.size[0], p.there])).toEqual([["body", 200, 1], ["door", 100, 0.5], ["line", 100, expect.closeTo(0.1, 5)]]);
  });
  it("lays a screen on the front of the object it is on, and turns it along", () => {
    const stage = stageOf(moment([solid("phone", [part("body")], { turnY: 30, lift: 50 }), box("screen", { w: 200 })]));
    const [screen, phone] = [drawn(stage, "screen", 1.7), drawn(stage, "phone", 1.7)];
    expect(screen.lift).toBe(71);
    expect(screen.pivot).toMatchObject({ x: expect.closeTo(phone.x, 1), y: expect.closeTo(phone.y, 1), turnX: expect.closeTo(phone.turnX, 1), turnY: expect.closeTo(phone.turnY, 1) });
    expect(Math.abs(phone.turnY - 30)).toBeLessThan(4);
    expect(drawn(stageOf(moment([solid("phone", [part("body")], { turnY: 30 }), text("line", "Hi.", { y: 900, w: 200, pin: true })])), "line", 1.9).pivot).toBeUndefined();
  });
  it("does not show an object going that the camera is inside of", () => {
    const next = moment([box("b")]);
    const goingAt = (scale: number) => stageOf(moment([solid("machine", [part("body")], { scale }), box("b")]), next).at(2).some((d) => d.el.id === "machine");
    expect([goingAt(1), goingAt(8)]).toEqual([true, false]);
  });
  it("knows how long each thing is there", () => {
    const runs = runsOf([moment([box("a"), text("line", "One.")]), moment([box("a"), text("line", "Two.")])]);
    expect(runs.map(({ id, from, to }) => [id, from, to])).toEqual([["a", 0, 1], ["line", 0, 0], ["line", 1, 1]]);
  });
});

describe("a melt", () => {
  const stage = stageOf(moment([text("line", "Hello there.", { y: 500 }), box("dot", { y: 900, w: 40, h: 40 })]), moment([box("card", { y: 1000, from: "dot" })], { melt: "dot" }));
  it("pulls everything into one point, which the next thing opens out of", () => {
    const line = drawn(stage, "line", 1.82);
    expect(line.y).toBeGreaterThan(560);
    expect(line.melted).toBeGreaterThan(0);
    const [first, open] = [drawn(stage, "card", 1.95), drawn(stage, "card", 3.5)];
    expect(first.w).toBeLessThan(260);
    expect(Math.abs(first.y - 900)).toBeLessThan(60);
    expect(Math.abs(open.w - 400)).toBeLessThan(6);
  });
  it("leaves nothing of the moment before behind", () => expect(stage.at(2.4).map((d) => d.el.id)).toEqual(["card"]));
});

describe("flow", () => {
  const walk = stageOf(moment([box("card", { y: 300 }), text("label", "Hi", { x: 540, y: 300, w: 100, h: 60 })]), moment([box("card", { x: 900, y: 1500 })], { camera: { zoom: 1, x: 900, y: 960, tiltX: 10, tiltY: -20, roll: 0 } }), moment([box("card")]));
  it("keeps things and the camera moving right up to the next move", () => {
    for (const t of [2.9, 3.3, 3.7]) {
      const [a, b] = [walk.camera(t), walk.camera(t + 0.1)];
      expect(Math.abs(drawn(walk, "card", t + 0.1).y - drawn(walk, "card", t).y)).toBeGreaterThan(0.3);
      expect(Math.abs(b.tiltY - a.tiltY) + Math.abs(b.tiltX - a.tiltX) + Math.abs(b.zoom - a.zoom) * 100).toBeGreaterThan(0.3);
    }
  });
  it("leans a thing into where it goes, with all that lies on it", () => {
    const stage = stageOf(moment([box("card", { x: 200 }), text("label", "Hi", { x: 200, y: 900, w: 100, h: 60 })]), moment([box("card", { x: 1000 }), text("label", "Hi", { x: 1000, y: 900, w: 100, h: 60 })]));
    const [card, label] = [drawn(stage, "card", 2.05).pivot!, drawn(stage, "label", 2.05).pivot!];
    expect(card.roll).toBeGreaterThan(2);
    expect(label.roll).toBeCloseTo(card.roll, 5);
  });
  it("keeps an icon in the middle of its tile while the card under both still opens", () => {
    const tile = { x: 250, y: 700, w: 110, h: 110 };
    const stage = stageOf(moment([box("go", { x: 900, y: 1500, w: 120, h: 120 })]), moment([box("card", { w: 900, h: 800, from: "go" }), box("tile", tile), { kind: "icon", id: "sign", name: "play", color: "#ffffff", ...tile, w: 60, h: 60 }]));
    for (const t of [2.3, 2.6, 3.2]) {
      const [under, sign] = [drawn(stage, "tile", t), drawn(stage, "sign", t)];
      expect(Math.abs(sign.x - under.x)).toBeLessThan(1);
    }
  });
  it("brings an icon that was there already to the middle of its new tile", () => {
    const sign = { kind: "icon" as const, id: "sign", name: "play" as const, color: "#ffffff", w: 160, h: 160 };
    const tile = { x: 250, y: 700, w: 110, h: 110 };
    const stage = stageOf(moment([box("go", { x: 540, y: 960, w: 400, h: 400 }), { ...sign, x: 540, y: 960 }]), moment([box("go", { w: 900, h: 800 }), box("tile", tile), { ...sign, ...tile, w: 60, h: 60 }]));
    for (const t of [2.8, 3.2]) {
      const [under, on] = [drawn(stage, "tile", t), drawn(stage, "sign", t)];
      expect(Math.hypot(on.x - under.x, on.y - under.y)).toBeLessThan(6);
    }
  });
  it("lets something wait for its beat, and what lies on it waits too", () => {
    const stage = stageOf(moment([box("a")]), moment([box("a"), box("late", { y: 1500, wait: 1 }), text("label", "Hi", { y: 1500, w: 100, h: 60 })]));
    const late = stage.entersAt(1, "late");
    expect(late).toBeCloseTo(2 - 0.11 + 0.5, 5);
    expect(drawn(stage, "late", late - 0.05)).toBeUndefined();
    expect(drawn(stage, "late", late + 0.05)).toBeDefined();
  });
});

describe("what is checked without drawing", () => {
  it("finds nothing wrong with the ads the designer learns from", () => {
    expect(adProblems({ look: EXAMPLE_LOOK, moments: EXAMPLE_MOMENTS }, SCRIPT)).toEqual([]);
    expect(adProblems(LIGHT_AD, { address: "assistant.thyshansen.com" })).toEqual([]);
  });

  it("wants an ad that is as light or dark as the product, above all at the end", () => {
    const dark = adProblems({ look: EXAMPLE_LOOK, moments: EXAMPLE_MOMENTS }, { ...SCRIPT, theme: "light" }).join();
    expect(dark).toMatch(/last moment has a light background/);
    expect(dark).toMatch(/of the ad is not/);
    expect(adProblems(LIGHT_AD, { address: "assistant.thyshansen.com", theme: "light" })).toEqual([]);
  });
  const problems = (...moments: AdMoment[]) => adProblems({ look, moments }).join("\n");
  it.each([
    ["a cut", [moment([box("a")]), moment([box("b")])], /this is a cut/],
    ["two things with one id", [moment([box("a"), box("a")])], /Two elements are called "a"/],
    ["a press on nothing", [moment([box("a")], { tap: "go" })], /taps "go"/],
    ["something out of nowhere", [moment([box("a")]), moment([box("a"), box("b", { from: "c" })])], /comes from "c"/],
    ["an icon we do not have", [moment([{ kind: "icon", id: "i", x: 540, y: 900, w: 90, h: 90, name: "no-such-icon", color: "#000000" }])], /no icon "no-such-icon"/],
    ["letters larger than their box", [moment([text("line", "What if you did both?", { h: 100 })])], /does not fit its/],
    ["letters off the screen", [moment([text("line", "Paste your notes.", { x: 200 })])], /runs off the screen/],
    ["letters nobody can see", [moment([text("line", "Hello.", { color: "#eeeeee" })])], /can hardly be read/],
    ["letters on a card of their colour", [moment([box("card", { w: 900 }), text("line", "Hello.", { y: 900 })])], /can hardly be read/],
    ["more than three colours", [moment([box("a", { fill: "#1bd2a7" }), box("b", { fill: "#9132e8" }), box("c", { fill: "#e2502b" }), box("d", { fill: "#2563eb" })])], /4 different colours/],
    ["too many coloured backgrounds", Array.from({ length: 3 }, () => moment([box("a", { fill: "#111111" })], { bg: ["#1bd2a7", "#1bd2a7"] })), /3 backgrounds are in colour/],
    ["words on top of each other", [moment([text("line", "Hello there."), text("more", "Hello again.", { y: 420 })])], /on top of each other/],
  ])("finds %s", (_, moments, problem) => expect(problems(...moments)).toMatch(problem));

  it("misses the name and the address when they are not there", () => {
    const without = EXAMPLE_MOMENTS.map((m) => ({ ...m, elements: m.elements.filter((e) => e.kind !== "text" || e.text !== "junbi.study") }));
    const said = adProblems({ look: { ...EXAMPLE_LOOK, name: "Ringo" }, moments: without }, SCRIPT).join("\n");
    for (const p of [/address junbi.study/, /name Ringo/]) expect(said).toMatch(p);
  });
  it("does not let an ad stand still", () => {
    const allAtOnce = EXAMPLE_MOMENTS.map((m) => ({ ...m, beats: m.beats * 2, elements: m.elements.map((e) => ({ ...e, wait: undefined })) }));
    expect(adProblems({ look: EXAMPLE_LOOK, moments: allAtOnce }, SCRIPT).join()).toMatch(/nothing new happens for/);
  });
  const said = (...moments: AdMoment[]) => adProblems({ look, moments }, { address: "ringo.example" }).join("\n");
  const alone = (words: string) => moment([text("line", words, { y: 960 })]);
  it.each([
    ["too many words around the product", ["Always so busy.", "Never any time.", "Try something new.", "It just works.", "You will see.", "Hi."].map(alone), /15 words stand by themselves/],
    ["a whole sentence on its own", [alone("This is a very long line."), alone("Hi.")], /6 words, at most 5/],
    ["a caption next to the product", [moment([box("card", { y: 1200 }), text("line", "Look here.")]), alone("Hi.")], /"Look here." stands next to "card"/],
    ["a screen full of small print", [moment([box("card", { w: 1000, h: 1000 }), text("line", "word ".repeat(21).trim(), { y: 900, size: 50, h: 600 })]), alone("Hi.")], /21 words in it, at most 14/],
    ["an ad that is read instead of watched", [...Array.from({ length: 5 }, (_, i) => moment([box("card", { w: 1000, h: 1000 }), text(`t${i}`, `${i} one two three four five six seven eight`, { y: 900, size: 50, h: 600 })])), alone("Hi.")], /45 words are on the screen[^]*0 moments have no words/],
    ["crooked words", [{ ...alone("Hello."), camera: { zoom: 1, x: 540, y: 960, tiltX: 0, tiltY: 20, roll: 0 } }, alone("Hi.")], /words are seen crooked/],
    ["a slide show", [moment([box("a")]), moment([box("a")])], /0 moments melt in/],
  ])("does not want %s", (_, moments, problem) => expect(said(...moments)).toMatch(problem));
  it("gives words the time it takes to read them", () => {
    expect(adProblems({ look: EXAMPLE_LOOK, moments: EXAMPLE_MOMENTS.map((m) => ({ ...m, beats: 1 })) }, SCRIPT).join()).toMatch(/Give it more beats/);
  });
  it.each([
    ["something that is not there", moment([box("b", { from: "dot" })], { melt: "gone" }), /melts out of "gone"/],
    ["something that stays", moment([box("a"), box("b", { from: "a" })], { melt: "a" }), /melts out of "a", which has to be/],
    ["something nothing comes out of", moment([box("b")], { melt: "a" }), /nothing in it comes "from" that/],
  ])("cannot melt out of %s", (_, next, problem) => expect(problems(moment([box("a")]), next)).toMatch(problem));
  it("comes with everything a designer needs", () => {
    expect(AD_TOOLS.icons).toContain("play");
    expect(AD_TOOLS.build({ look: EXAMPLE_LOOK, moments: EXAMPLE_MOMENTS })).toEqual(list);
  });
});
