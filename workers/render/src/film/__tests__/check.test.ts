import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let found: string[] = [];
let info = { width: 540, height: 960, fps: 30, frames: 300, audio: true };
vi.mock("../../render/media", () => ({ probeVideo: async () => info, run: async () => ({ stdout: Buffer.from(JSON.stringify({ problems: found })) }) }));
const { checkFilm } = await import("../check");

let work: string;
const put = (name: string, data: unknown) => fs.writeFile(path.join(work, name), typeof data === "string" ? data : JSON.stringify(data));
const check = () => checkFilm(work, { python: "python3" });

beforeEach(async () => {
  found = [];
  info = { width: 540, height: 960, fps: 30, frames: 300, audio: true };
  work = await fs.mkdtemp(path.join(os.tmpdir(), "film-check-"));
  await fs.mkdir(path.join(work, "out"));
  await fs.mkdir(path.join(work, "src/films/film"), { recursive: true });
  await put("out/draft.mp4", "video");
  await put("src/films/film/words.json", [{ w: "Hi", s: 0, e: 0.5, p: "." }, { w: "there", s: 1, e: 9.7, p: "." }]);
  await put("shots.json", [{ id: "a", start: 0, end: 4, what: "A dad opens a diary" }, { id: "b", start: 4, end: 10, what: "A dog eats" }]);
  await put("REVIEW.md", "A dad finds a diary.");
});
afterEach(() => fs.rm(work, { recursive: true, force: true }));

describe("the check of a finished film", () => {
  it("has nothing to say about a good one", async () => {
    expect(await check()).toMatchObject({ seconds: 10, problems: [], review: "A dad finds a diary.", shots: [{ what: "A dad opens a diary" }, { what: "A dog eats" }] });
  });

  it("hands on what the builder says as plain text", async () => {
    await put("REVIEW.md", "# Review\n\n**1. The opening.** A box tips over.\n");
    expect((await check()).review).toBe("1. The opening. A box tips over.");
  });

  it("says why when there is no film", async () => {
    await fs.rm(path.join(work, "out/draft.mp4"));
    await expect(check()).rejects.toThrow("there is no draft");
    await put("STUCK.md", "The voice file is empty.");
    await expect(check()).rejects.toThrow("The voice file is empty.");
  });

  it("passes on who stands inside a table, as the renderer found it", async () => {
    await put("out/draft.clashes.txt", "[clash] dad stands inside the table at 14.6 s\nnot one of ours\n[clash] girl stands inside the desk at 20.0 s\n");
    expect((await check()).problems).toEqual(["dad stands inside the table at 14.6 s", "girl stands inside the desk at 20.0 s"]);
  });

  it.each([
    [{ frames: 90 }, "3.0 seconds long"],
    [{ width: 960, height: 540 }, "960 x 540"],
    [{ fps: 24 }, "24 frames a second"],
  ])("does not take something that is not a vertical short", async (wrong, message) => {
    info = { ...info, ...wrong };
    await expect(check()).rejects.toThrow(message);
  });

  it("collects everything worth another try", async () => {
    found = ["frozen at 3 s"];
    info = { ...info, frames: 285, audio: false };
    await put("shots.json", "not a list");
    const { problems, shots } = await check();
    expect(problems).toEqual(["frozen at 3 s", "the film has no sound", expect.stringContaining("the last words are cut off"), expect.stringContaining("shots.json")]);
    expect(shots.map((s) => s.what)).toEqual(["Hi.", "there."]);
  });

  it("notices a long silent end", async () => {
    info = { ...info, frames: 420 };
    await put("shots.json", [{ id: "a", start: 0, end: 14, what: "A dad" }]);
    expect((await check()).problems).toEqual(["the film goes on for 4.3 s after the last word"]);
  });
});
