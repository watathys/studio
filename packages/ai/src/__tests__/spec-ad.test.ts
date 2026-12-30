import { ShotListSchema, type AdMoment, type ShotList, type SiteClip } from "@lore/shared";
import { describe, expect, it } from "vitest";
import type { ReviseNote, ReviseProject } from "../revise/types";
import { reviseNotes } from "../revise/revise-notes";
import type { CutClip, SeenPage } from "../site-film";
import type { StillSheet } from "../planner/types";
import { NoFilmError, runSpecAd, type SpecAdDeps, type SpecAdVideo } from "../spec-ad";
import { designRules, exampleText } from "../spec-ad/design-rules";
import { EXAMPLE_LOOK, EXAMPLE_MOMENTS } from "../spec-ad/example";
import { BOOKENDS_LOOK, BOOKENDS_MOMENTS } from "../spec-ad/example-bookends";
import { AD_TOOLS } from "../../../renderer/src/spec-ad/build";
import { fakeClient } from "./fake-client";
import { BRIEF } from "./script-fixtures";

const PAGE: SeenPage = { path: "/", title: "Junbi", headings: [], text: "Turn notes into a podcast.", controls: [{ kind: "button", name: "Scan" }] };
const CLIP = { id: "11111111-1111-4111-8111-111111111111", description: "Notes being pasted", page_path: "/", video_path: "b/1.mp4", width: 1438, height: 900, seconds: 5, events: [] } as unknown as SiteClip;
const ANGLE = "Turn your notes into something to listen to.\nShow notes becoming flashcards and a podcast.";
const PLAN = "Paste your notes. Scan and Extract. Cards. The podcast player.";
const AD: SpecAdVideo = { brandId: "brand", brandName: "Junbi", brief: BRIEF, address: "junbi.study", angle: ANGLE, plan: PLAN, signedIn: false };
const scene = (over = {}) => ({ first_line: 1, last_line: 1, shows: "Notes being pasted", clip: null as string | null, actions: [{ do: "open", path: "/" }, { do: "click", name: "Scan" }], ...over });
const reused = scene({ first_line: 2, last_line: 2, clip: "C1", actions: [] });

const { name: _name, ...LOOK } = EXAMPLE_LOOK;
const REASON = { trouble: "There are too many notes to get through.", better: "They can study while they do something else.", opening: "Too many notes?", worth: "Study anywhere." };
const DESIGN = { reason: REASON, example: "Notes on memory go in, a card and a podcast come out.", chain: "A sheet becomes a machine, a card, a player and the logo.", taken: [{ picture: "P1", what: "The box the notes are pasted in." }], look: LOOK, moments: EXAMPLE_MOMENTS };
const SHOTS = AD_TOOLS.build({ look: EXAMPLE_LOOK, moments: EXAMPLE_MOMENTS });
const NOTHING = { edits: [], look: null };
/** Moment `i` of the example with other words in place of `was`. */
const reworded = (i: number, was: string, now: string): AdMoment => ({ ...EXAMPLE_MOMENTS[i]!, elements: EXAMPLE_MOMENTS[i]!.elements.map((e) => (e.kind === "text" && e.text === was ? { ...e, text: now } : e)) });
const edit = (shot: string, moment: AdMoment | null, notes: string[] = []) => ({ shot, moment, notes, says: "Changed it." });
const SHEET: StillSheet = { image: { mediaType: "image/jpeg", data: new Uint8Array([1]) }, columns: 5, tiles: [{ shot_id: "A1", part: "hook_A" }] };

function world(scenes: { clip: string | null }[], answers: object[], over: Partial<SpecAdDeps> = {}) {
  const [saved, notes, used, logs] = [[] as ShotList[], [] as string[], [] as string[], [] as string[]];
  const filmed = scenes.some((s) => s.clip === null) ? [{ clips: scenes.flatMap((s, i) => (s.clip === null ? [{ id: `scene_${i + 1}`, good: true, why: "-" }] : [])) }] : [];
  const { client, calls } = fakeClient([{ scenes }, ...filmed, ...answers].map((input) => ({ input })));
  const deps: SpecAdDeps = {
    client,
    tools: AD_TOOLS,
    log: (message) => logs.push(message),
    load: async () => AD,
    clips: async () => [CLIP],
    look: async () => [PAGE],
    film: async (all) => all.map((s): CutClip => ({ scene: s.id, video: "/tmp/a.mp4", stills: [new Uint8Array([1])], width: 1438, height: 900, seconds: 5, events: [] })),
    save: async () => ({ ...CLIP, id: "22222222-2222-4222-8222-222222222222" }),
    picture: async (all) => ({ colors: { theme: "dark", page: "#07080c", colors: ["#14b8a6", "#9333ea"] }, pictures: all.map(({ clip, line }) => ({ clip: clip.id, path: clip.video_path, width: clip.width, height: clip.height, at: 2, shows: line, image: new Uint8Array([1]) })) }),
    countUses: async (ids) => void used.push(...ids),
    saveVersion: async (_p, list, note) => (saved.push(list), notes.push(note)),
    renderStills: async () => [SHEET],
    ...over,
  };
  return { deps, calls, saved, notes, used, logs };
}
const asked = (call: unknown) => JSON.stringify(call);

describe("what the designer learns from", () => {
  it("is never the company's own ad", () => {
    expect(exampleText("junbi ")).not.toMatch(/junbi|flashcard/i);
    expect(exampleText("Bookends")).not.toMatch(/bookends|wren/i);
    expect(exampleText("Acme")).toMatch(/Junbi[^]*Bookends/);
  });
  it("could be made as it is", () => {
    expect(ShotListSchema.safeParse(AD_TOOLS.build({ look: EXAMPLE_LOOK, moments: EXAMPLE_MOMENTS })).error).toBeUndefined();
    expect(ShotListSchema.safeParse(AD_TOOLS.build({ look: BOOKENDS_LOOK, moments: BOOKENDS_MOMENTS })).error).toBeUndefined();
  });
  it("is not in the rules, or every ad would go the same way", () => expect(designRules([])).not.toMatch(/laundry|podcast|flashcard|journal|2am|gym/i));
});

describe("making an approved ad", () => {
  it("films what is missing, designs from pictures of the product, looks at the result and saves it", async () => {
    const w = world([scene(), reused], [DESIGN, NOTHING]);
    expect(await runSpecAd("p", w.deps)).toEqual({ status: "done", version: 1, scenes: 2 });
    expect(w.saved).toEqual([SHOTS]);
    expect(w.notes).toEqual(["A spec ad drawn from 1 new clip and 1 clip from earlier videos."]);
    expect(w.used).toHaveLength(2);
    expect(asked(w.calls[0])).toContain("This video is a spec ad");
    for (const part of ["Picture P2, 1438 by 900", "#14b8a6", "Show notes becoming flashcards", "The podcast player", '"type":"image"']) expect(asked(w.calls[2]!.messages)).toContain(part);
  });
  it("shows the designer a clip once, however many lines it is for", async () => {
    const w = world([reused, { ...reused, first_line: 4, last_line: 4 }], [DESIGN, NOTHING]);
    await runSpecAd("p", w.deps);
    expect(asked(w.calls[1]!.messages)).toContain("Picture P1");
    expect(asked(w.calls[1]!.messages)).not.toContain("Picture P2");
  });
  it("puts the real product next to the drawn ad when it is looked at", async () => {
    const w = world([reused], [DESIGN, NOTHING]);
    await runSpecAd("p", w.deps);
    expect(asked(w.calls[2]!.messages)).toMatch(/The real product:[^]*The ad\. Stills/);
  });
  it("cuts pieces out of the pictures it was shown, and no others", async () => {
    const last = EXAMPLE_MOMENTS.length - 1;
    const withPicture = (picture: string) => ({ ...DESIGN, moments: EXAMPLE_MOMENTS.map((m, i) => (i === last ? { ...m, elements: [{ kind: "image", id: "photo", x: 540, y: 300, w: 200, h: 200, radius: 0, picture, box: [0, 0, 300, 300] }, ...m.elements] } : m)) });
    const w = world([reused], [withPicture("P7"), withPicture("P1"), NOTHING]);
    await runSpecAd("p", w.deps);
    expect(asked(w.calls[2]!.messages.at(-1))).toMatch(/P7, which is not one of the pictures/);
    expect(w.saved[0]!.shots.at(-1)!.ad!.elements[0]).toMatchObject({ kind: "image", cut: { clip: CLIP.id, path: "b/1.mp4", at: 2, box: [0, 0, 300, 300] } });
  });
  it("never lets an icon through that cannot be drawn", async () => {
    const wrong = { ...EXAMPLE_MOMENTS[0]!, elements: [...EXAMPLE_MOMENTS[0]!.elements, { kind: "icon", id: "bread", x: 540, y: 1500, w: 90, h: 90, name: "sourdough", color: "#000000" }] };
    const w = world([reused], [{ ...DESIGN, moments: [wrong, ...EXAMPLE_MOMENTS.slice(1)] }, DESIGN, NOTHING]);
    await runSpecAd("p", w.deps);
    expect(asked(w.calls[2]!.messages.at(-1))).toMatch(/no icon/);
    expect(w.saved).toEqual([SHOTS]);
  });
  it("sends back an ad that only shows how the product works", async () => {
    const w = world([reused], [{ ...DESIGN, reason: { ...REASON, opening: "Paste your notes", worth: "Too many notes?" } }, DESIGN, NOTHING]);
    await runSpecAd("p", w.deps);
    expect(asked(w.calls[2]!.messages.at(-1))).toMatch(/open with the trouble[^]*what that is worth/);
    expect(w.saved).toEqual([SHOTS]);
  });
  it("finds a line that is in two pieces", async () => {
    const [first, ...rest] = EXAMPLE_MOMENTS;
    const halves = first!.elements.flatMap((e): object[] => (e.kind === "text" ? [{ ...e, text: "Too many" }, { ...e, id: "asks-2", y: e.y + 170, text: "notes?" }] : [{ ...e, y: 1300 }])) as unknown as AdMoment["elements"];
    const w = world([reused], [{ ...DESIGN, moments: [{ ...first!, elements: halves }, ...rest] }, NOTHING]);
    expect(await runSpecAd("p", w.deps)).toMatchObject({ status: "done", version: 1 });
  });
  it("has the features of the plan filmed, or the angle when the client wrote another one", async () => {
    const asks = async (video: SpecAdVideo) => {
      const w = world([reused], [DESIGN, NOTHING], { load: async () => video });
      await runSpecAd("p", w.deps);
      return [asked(w.calls[0]!.messages), asked(w.calls[1]!.messages)] as const;
    };
    const [film] = await asks(AD);
    for (const step of ["1. (6.0 s) Paste your notes.", "3. (6.0 s) Cards.", "5. (6.0 s) The home page, with the logo"]) expect(film).toContain(step);
    const [own, design] = await asks({ ...AD, angle: "Show the player. Then the cards.", plan: null });
    for (const step of ["1. (6.0 s) Show the player.", "2. (6.0 s) Then the cards.", "3. (6.0 s) The home page"]) expect(own).toContain(step);
    expect(design).not.toContain("The features in it");
  });
  it("has faults repaired moment by moment, before anyone looks", async () => {
    const said = EXAMPLE_MOMENTS[0]!.elements.find((e) => e.kind === "text")!;
    const wordy = { ...EXAMPLE_MOMENTS[0]!, elements: EXAMPLE_MOMENTS[0]!.elements.map((e) => (e === said ? { ...e, text: "Do you have too many notes?", size: 60 } : e)) } as AdMoment;
    const w = world([reused], [{ ...DESIGN, moments: [wordy, ...EXAMPLE_MOMENTS.slice(1)] }, { edits: [edit("A1", EXAMPLE_MOMENTS[0]!)], look: null }, NOTHING]);
    await runSpecAd("p", w.deps);
    expect(asked(w.calls[2]!.messages)).toMatch(/is 6 words, at most 5 may stand by themselves/);
    expect(w.saved).toEqual([SHOTS]);
  });
  it("saves a second version when the look at it finds something", async () => {
    const brighter = { ...EXAMPLE_MOMENTS[1]!, beats: EXAMPLE_MOMENTS[1]!.beats + 1 };
    const w = world([reused], [DESIGN, { edits: [edit("b1", brighter)], look: null }]);
    expect(await runSpecAd("p", w.deps)).toMatchObject({ version: 2 });
    expect(w.saved[1]!.shots[1]!.ad).toEqual(brighter);
    expect(w.notes[1]).toBe("Changed it.");
  });
  it.each([["nobody can draw stills", async () => null], ["drawing them fails", async () => Promise.reject(new Error("down"))]])("keeps the ad when %s, and says so in the log", async (_, renderStills) => {
    const w = world([reused], [DESIGN], { renderStills });
    expect(await runSpecAd("p", w.deps)).toMatchObject({ status: "done", version: 1 });
    expect(w.logs).toHaveLength(1);
  });
  it("still works from earlier clips when the site cannot be seen", async () => {
    const w = world([reused], [DESIGN, NOTHING], { look: async () => Promise.reject(new Error("down")) });
    expect(await runSpecAd("p", w.deps)).toMatchObject({ status: "done", scenes: 1 });
  });
  it("refuses to make an ad without the product, also when only the logo was filmed", async () => {
    await expect(runSpecAd("p", world([], []).deps)).rejects.toThrow(NoFilmError);
    await expect(runSpecAd("p", world([scene({ first_line: 5, last_line: 5, clip: "C1", actions: [] })], []).deps)).rejects.toThrow(NoFilmError);
  });
  it("does nothing the second time", async () => {
    const w = world([], [], { load: async () => null, look: async () => expect.unreachable() });
    expect(await runSpecAd("p", w.deps)).toEqual({ status: "already_made" });
  });
});

describe("notes on a finished ad", () => {
  const note = (id: string, shotId: string, text: string) => ({ id, shotId, text }) as ReviseNote;
  const revise = async (notes: ReviseNote[], ...answers: object[]) => {
    const { client, calls } = fakeClient(answers.map((a) => ({ input: { ...NOTHING, skipped: [], ...a } })));
    return { result: await reviseNotes({ list: SHOTS } as ReviseProject, notes, { client, adTools: AD_TOOLS }), calls };
  };
  const fast = { ...EXAMPLE_MOMENTS[1]!, beats: EXAMPLE_MOMENTS[1]!.beats + 1 };

  it("changes one moment and leaves the rest alone", async () => {
    const { result } = await revise([note("n1", "b1", "A little longer")], { edits: [edit("b1", fast, ["n1"])] });
    expect(result).toMatchObject({ applied: ["n1"], respoken: [], soundRequest: null, summary: "Changed it." });
    expect(result.list!.shots.map((s) => s.ad)).toEqual(EXAMPLE_MOMENTS.map((m, i) => (i === 1 ? fast : m)));
  });
  it("gives it another song", async () => {
    const { result } = await revise([note("n1", "A1", "Calmer music")], { look: { look: { ...LOOK, music: { mood: "chill", bpm: 112, key: 2 } }, notes: ["n1"], says: "Calmer." } });
    expect(result.list!.ad).toEqual({ ...EXAMPLE_LOOK, music: { mood: "chill", bpm: 112, key: 2 } });
  });
  it("says why a note cannot be done, and then makes no new version", async () => {
    const { result } = await revise([note("n1", "A1", "Add a voice")], { skipped: [{ note: "n1", reason: "An ad has no voice." }] });
    expect(result).toMatchObject({ list: null, applied: [], skipped: [{ note_id: "n1", reason: "An ad has no voice." }] });
  });
  it.each([
    ["a moment that is not there", [edit("b99", fast, ["n1"])], /no moment/],
    ["taking the name out", [edit(`b${EXAMPLE_MOMENTS.length - 1}`, null, ["n1"])], /cannot be taken out/],
    ["words that do not fit", [edit("b1", reworded(1, "Scan & Extract", "But also, all of that laundry in the big basket upstairs, again."), ["n1"])], /does not fit|runs off/],
    ["a note without an answer", [], /not answered/],
  ])("sends back %s", async (_, edits, problem) => {
    const { calls } = await revise([note("n1", "b1", "Fix it")], { edits }, { edits: [edit("b1", fast, ["n1"])] });
    expect(asked(calls[1]!.messages.at(-1))).toMatch(problem);
  });
});
