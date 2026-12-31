import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FilmWorkSchema, ShotListSchema, type ShotList } from "@lore/shared";
import type { CheckedFilm } from "../check";
import type { FilmMaterial, FilmStore } from "../store";

// The parts that need a Mac, Claude and Chrome are stood in for; what is tested is the order of things and what is saved.
const did: string[] = [];
let claudeFails: string | null = null;
let uploadsFail = 0;
let problems: string[][] = [];
let dir: string;
let secondLook = false;

vi.mock("../process", async (original) => ({ ...(await original<object>()), sleep: async (ms: number) => void did.push(`wait ${ms / 1000}`) }));
vi.mock("../tools", () => ({ filmTools: async () => ({ root: "/tools", modules: "/tools/m", python: "python3", chrome: "" }) }));
vi.mock("../renderer", () => ({
  checkBox: async () => void did.push("box"),
  filmRenderer: () => ({ tend: async () => undefined, job: async (_: string, line: string) => (did.push(line), "OK"), close: async () => undefined }),
}));
vi.mock("../claude", () => ({
  runClaude: async (_: unknown, job: { prompt: string }) => {
    const step = job.prompt.startsWith("Build") ? "build" : job.prompt.startsWith("The client") ? "revise" : job.prompt.startsWith("You did not make") ? "second look" : "repair";
    did.push(step);
    if (claudeFails === step) throw new Error(`${step} broke`);
    return { costUsd: 1, turns: 1, minutes: 1 };
  },
}));
vi.mock("../folder", async (original) => {
  const real = await original<typeof import("../folder")>();
  const work = async (paths: { work: string; logs: string }) => {
    for (const d of ["voice/takes", "assets", "out", "tmp", "scripts", "node_modules"]) await fs.mkdir(path.join(paths.work, d), { recursive: true });
    await fs.writeFile(path.join(paths.work, "scripts/worker.mjs"), "");
    await fs.writeFile(path.join(paths.work, "out/draft.mp4"), "video");
    await fs.writeFile(path.join(paths.work, "voice/takes/hook.json"), '[{"w":"Hi","s":0,"e":0.5}]');
  };
  return {
    ...real,
    newFolder: async (p: never) => (did.push("new folder"), work(p)),
    openArchive: async (p: never) => (did.push("open archive"), work(p)),
    archive: async (p: { good: string }) => (await fs.writeFile(p.good, "source"), p.good),
  };
});
vi.mock("../check", () => ({
  checkFilm: async (work: string, _l: string, _t: unknown, name = "draft"): Promise<CheckedFilm> => ({
    video: path.join(work, `out/${name}.mp4`), seconds: 10, review: "A dad finds a diary.\nLook at the dog.", problems: problems.shift() ?? [],
    shots: [{ id: "a", start: 0, end: 4, what: "A dad opens a diary" }, { id: "b", start: 4, end: 10, what: "A dog eats" }],
    words: [{ w: "Hi", s: 0, e: 0.5, p: "hook" }, { w: "there.", s: 1, e: 9.7, p: "body" }],
  }),
}));
vi.mock("../../render/media", () => ({ run: async () => ({ stdout: Buffer.from("") }), probeVideo: async () => ({ width: 1080, height: 1920, fps: 30, frames: 300, audio: true }), fitVideo: async (file: string) => file, thumbOf: async () => "data:thumb" }));
vi.mock("../../voice/audio/ffmpeg", () => ({ frameJpeg: async () => Buffer.from("jpg") }));

const { runFilmJob } = await import("../run-film");
const P = "20cbedc7-2d49-4595-bc20-0a9bbe7e7630";
const NOTE = "7f35af04-5471-434f-aabe-a499f7b88691";
const material: FilmMaterial = {
  brief: { title: "T", idea: "I", purpose: "views", kind: "howto", script: { hook: "Hi", body: ["there."] }, client: null },
  hook: { path: "h.wav", words: [{ w: "Hi", s: 0, e: 0.5 }] }, body: { path: "b.wav", words: [{ w: "there.", s: 0, e: 1 }] }, pictures: [{ path: "p.jpg", shows: "the home page" }],
};

function world() {
  const saved: { version?: number; list?: ShotList; changes?: unknown; note?: string; uploads: string[]; applied: string[]; renders: unknown[] } = { uploads: [], applied: [], renders: [] };
  const store: FilmStore = {
    loadMaterial: async () => material,
    fetch: async (_b, _f, to) => fs.writeFile(to, "x"),
    loadNotes: async (ids) => ids.map((id) => ({ id, renderId: "r", video: "v.mp4", frame: 90, x: 0.5, y: 0.5, w: null, h: null, text: "The book is in his shoulder" })),
    saveVersion: async (_p, version, list, note, changes) => void Object.assign(saved, { version, list, note, changes }),
    saveRender: async () => "render-1",
    markApplied: async (ids) => void saved.applied.push(...ids),
  };
  const files = {
    uploadFile: async (to: string) => {
      if (uploadsFail-- > 0) throw new Error("fetch failed");
      saved.uploads.push(to);
    },
    downloadFile: async (_: string, to: string) => (await fs.mkdir(path.dirname(to), { recursive: true }), await fs.writeFile(to, "f"), true),
    seedShots: async () => undefined, updateShot: async () => undefined, setRender: async (_: string, patch: unknown) => void saved.renders.push(patch),
  };
  const run = (film: object, over: object = {}) =>
    runFilmJob({ kind: "draft", version: 5, style_kind: "3d", style_version_id: null, resolution: "540x960", renders: {}, film: FilmWorkSchema.parse({ look: "style-short", hook: "A", ...film }), ...over } as never, P, {
      config: { dir, program: null, model: "sonnet", secondLook, apiKey: null, configDir: null }, store, files: files as never, ctx: { jobId: "j", signal: new AbortController().signal, progress: () => undefined },
    });
  return { saved, run };
}

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "film-run-"));
  did.length = 0;
  claudeFails = null;
  problems = [];
  uploadsFail = 0;
  secondLook = false;
});
afterEach(() => fs.rm(dir, { recursive: true, force: true }));

describe.runIf(process.platform === "darwin")("a film job", () => {
  it("builds and saves a version the rest of the app can read", async () => {
    const w = world();
    const result = await w.run({ do: "build" });
    expect(did).toEqual(["new folder", "box", "build"]);
    expect(w.saved.version).toBe(5);
    expect(ShotListSchema.parse(w.saved.list).film).toEqual({ look: "style-short", hook: "A" });
    expect(w.saved.uploads).toEqual([expect.stringContaining(".mp4"), `${P}/film/v5.tgz`]);
    expect(result).toMatchObject({ clips: 2, silent: false, flags: [] });
    expect(Object.keys(result.videos)).toEqual(["A"]);
  });

  it("does not lose a finished film to a bad connection", async () => {
    uploadsFail = 2;
    const w = world();
    await w.run({ do: "build" });
    expect(did).toEqual(["new folder", "box", "build", "wait 5", "wait 20"]);
    expect(w.saved.version).toBe(5);
    uploadsFail = 99;
    await expect(world().run({ do: "build" }, { version: 6 })).rejects.toThrow("fetch failed");
  });

  it("does not build again when only the saving was cut off", async () => {
    uploadsFail = 99;
    await expect(world().run({ do: "build" })).rejects.toThrow("fetch failed");
    uploadsFail = 0;
    did.length = 0;
    const w = world();
    await w.run({ do: "build" });
    expect(did).toEqual([]);
    expect(w.saved.version).toBe(5);
  });

  it("goes on in the same folder after it was cut off, and starts over for other work", async () => {
    claudeFails = "build";
    await expect(world().run({ do: "build" })).rejects.toThrow("build broke");
    claudeFails = null;
    did.length = 0;
    await world().run({ do: "build" });
    expect(did).toEqual(["build"]);
    did.length = 0;
    await world().run({ do: "build" }, { version: 6 });
    expect(did[0]).toBe("new folder");
  });

  it("tries once more when the check finds something, and tells what is left", async () => {
    problems = [[], ["a frozen picture at 3 s"], ["a frozen picture at 3 s"]];
    const result = await world().run({ do: "build" });
    expect(did.at(-1)).toBe("repair");
    expect(result.flags).toEqual([expect.objectContaining({ message: expect.stringContaining("frozen") })]);
  });

  it("has a second Claude look at the film in the careful way, once", async () => {
    secondLook = true;
    await world().run({ do: "build" });
    expect(did).toEqual(["new folder", "box", "build", "second look"]);
    did.length = 0;
    await world().run({ do: "revise", from_version: 4, note_ids: [NOTE] });
    expect(did).toEqual(["open archive", "box", "revise"]);
  });

  it("keeps the first film when the second look goes wrong", async () => {
    secondLook = true;
    claudeFails = "second look";
    const w = world();
    await w.run({ do: "build" });
    expect(did).toEqual(["new folder", "box", "build", "second look", "open archive"]);
    expect(w.saved.version).toBe(5);
  });

  it("works notes into the last good version, with a picture of each", async () => {
    const w = world();
    await w.run({ do: "revise", from_version: 4, note_ids: [NOTE] });
    expect(did).toEqual(["open archive", "box", "revise"]);
    const work = path.join(dir, P, "work");
    expect(await fs.readFile(path.join(work, "FEEDBACK.md"), "utf8")).toContain('At 3.0 s (frame 90), about the marked spot, see feedback/note-1.jpg:\n   "The book is in his shoulder"');
    expect(w.saved.applied).toEqual([NOTE]);
    expect(w.saved.changes).toMatchObject({ from_version: 4, summary: expect.stringContaining("A dad finds a diary.") });
  });

  it("tells the builder what was wrong with a video from before films", async () => {
    const w = world();
    await w.run({ do: "build", note_ids: [NOTE] });
    expect(await fs.readFile(path.join(dir, P, "work/BRIEF.json"), "utf8")).toContain("The book is in his shoulder");
    expect(w.saved.applied).toEqual([NOTE]);
    expect(w.saved.changes).toMatchObject({ from_version: 4 });
  });

  it("renders the final from the same version", async () => {
    const w = world();
    const result = await w.run({ do: "final" }, { kind: "final", resolution: "1080x1920", renders: { A: "r-A" } });
    expect(did).toEqual(["open archive", "box", "final 1"]);
    expect(w.saved.renders.at(-1)).toMatchObject({ status: "succeeded", progress: 100 });
    expect(result.videos.A).toContain("final");
    await expect(world().run({ do: "final" }, { kind: "final", resolution: "1080x1920", renders: {} })).rejects.toThrow("no final to fill");
  });
});
