import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { builtFile, builtJson, builtText } from "../files";
import { archive, clearAnswers, keyOf, newFolder, openArchive, readState, tidy, writeState } from "../folder";
import { filmConfig, filmPaths, type FilmPaths } from "../paths";
import type { FilmTools } from "../tools";

let dir: string;
let paths: FilmPaths;
let tools: FilmTools;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "film-test-"));
  paths = filmPaths(filmConfig({ FILM_DIR: dir }), "20cbedc7-2d49-4595-bc20-0a9bbe7e7630");
  const modules = path.join(dir, "_tools/node_modules");
  await fs.mkdir(path.join(modules, "remotion"), { recursive: true });
  tools = { root: path.join(dir, "_tools"), modules, python: "python3", chrome: "" };
});
afterEach(() => fs.rm(dir, { recursive: true, force: true }));

const has = (f: string) => fs.access(path.join(paths.work, f)).then(() => true, () => false);

describe.runIf(process.platform === "darwin")("a film's folder", () => {
  it("starts from the kit, with its tools and an empty place for the film", async () => {
    await newFolder(paths, "style-short", tools);
    for (const f of ["GUIDE.md", "example/film/film.ts", "scripts/worker.mjs", "node_modules/remotion", "voice/takes", "assets"]) expect(await has(f)).toBe(true);
    expect(await has("src/films/film/film.ts")).toBe(false);
  });

  it("comes back from its archive as it was, with today's guide and tools", async () => {
    await newFolder(paths, "style-short", tools);
    await fs.writeFile(path.join(paths.work, "src/films/film/film.ts"), "the film");
    await fs.writeFile(path.join(paths.work, "GUIDE.md"), "an old guide");
    await fs.writeFile(path.join(paths.work, "out/draft.mp4"), "big");
    const file = await archive(paths);
    await fs.writeFile(path.join(paths.work, "src/films/film/film.ts"), "a change that went wrong");
    await openArchive(paths, file, "style-short", tools);
    expect(await builtText(paths.work, "src/films/film/film.ts")).toBe("the film");
    expect(await builtText(paths.work, "GUIDE.md")).toContain("How to make this film");
    expect(await has("out/draft.mp4")).toBe(false);
    expect(await has("node_modules/remotion")).toBe(true);
  });

  it("forgets earlier answers and jobs, and gives back the space when it is done", async () => {
    await newFolder(paths, "style-short", tools);
    for (const f of ["REVIEW.md", "STUCK.md", "lookdev/jobs/old.job", ".claude"]) await fs.writeFile(path.join(paths.work, f), "x");
    await clearAnswers(paths.work);
    for (const f of ["REVIEW.md", "STUCK.md", "lookdev/jobs/old.job", ".claude"]) expect(await has(f)).toBe(false);
    await tidy(paths);
    expect(await has("node_modules")).toBe(false);
    expect(await has("src")).toBe(true);
  });
});

describe("what a folder is for", () => {
  it("is remembered, and a broken note means nothing is known", async () => {
    await fs.mkdir(paths.home, { recursive: true });
    expect(await readState(paths)).toBeNull();
    await writeState(paths, { key: "k", version: 2 });
    expect(await readState(paths)).toEqual({ key: "k", version: 2 });
    await fs.writeFile(paths.state, "{");
    expect(await readState(paths)).toBeNull();
    expect(keyOf({ a: 1 })).toBe(keyOf({ a: 1 }));
    expect(keyOf({ a: 1 })).not.toBe(keyOf({ a: 2 }));
  });
});

describe("files a build made", () => {
  it("are read, unless they point outside the folder", async () => {
    await fs.mkdir(paths.work, { recursive: true });
    await fs.writeFile(path.join(dir, "secret.txt"), "secret");
    await fs.symlink(path.join(dir, "secret.txt"), path.join(paths.work, "REVIEW.md"));
    await expect(builtText(paths.work, "REVIEW.md")).rejects.toThrow("outside its own folder");
    expect(await builtFile(paths.work, "nothing.md")).toBeNull();
    await fs.writeFile(path.join(paths.work, "a.json"), '{"a":1}');
    expect(await builtJson(paths.work, "a.json")).toEqual({ a: 1 });
    expect(await builtJson(paths.work, "nothing.json")).toBeNull();
  });
});
