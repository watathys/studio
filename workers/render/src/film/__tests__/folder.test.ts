import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FILM_LOOKS } from "@lore/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { builtFile, builtJson, builtText } from "../files";
import { archive, clearAnswers, keyOf, newFolder, openArchive, readState, tidy, writeState } from "../folder";
import { CRAFT, filmConfig, filmPaths, lookDir, type FilmPaths } from "../paths";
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
  it("starts from the kit, with its tools, the cheat sheet and a small sample to replace", async () => {
    await newFolder(paths, "style-short", tools);
    for (const f of ["GUIDE.md", "CHEATSHEET.md", "CHANGES.md", "audio/film_audio.py", "src/films/film/film.ts", "example/film/film.ts", "scripts/worker.mjs", "node_modules/remotion", "voice/takes", "assets"]) expect(await has(f)).toBe(true);
  });

  it.each(FILM_LOOKS)("has the picked style in it: %s", async (look) => {
    await newFolder(paths, look, tools);
    expect(await builtText(paths.work, "src/look/index.ts", 20_000)).toContain(`slug: '${look}'`);
    expect(await builtText(paths.work, "LOOK.md")).toContain("# The style:");
    for (const f of ["src/look/LOOK.md", "src/look/CHEATSHEET.md", "src/look/sample"]) expect(await has(f)).toBe(false);
  });

  it.each(FILM_LOOKS)("explains how %s is drawn, and holds only the machinery it needs", async (look) => {
    await newFolder(paths, look, tools);
    const craft = CRAFT[look], sheet = (await builtText(paths.work, "CHEATSHEET.md", 60_000))!;
    expect(await builtText(paths.work, "DRAWING.md", 60_000)).toContain("# How it is drawn");
    expect(sheet).toContain("## Sound");
    expect(await has("src/engine")).toBe(craft === "3d");
    expect(await has("src/flat")).toBe(craft !== "3d");
    expect(await has("example/film/film.ts")).toBe(true);
    if (craft === "3d") return;
    expect(sheet).toContain("## The style's own tools");
    // the sample to replace is the style's own, never the 3D one
    expect(await builtText(paths.work, "src/films/film/film.ts", 60_000)).toContain("../../look");
    expect(await builtText(paths.work, "src/films/film/film.ts", 60_000)).not.toContain("engine/stage");
  });

  it.each(FILM_LOOKS.filter((l) => CRAFT[l] !== "3d"))("names only tools that exist in the cheat sheet of %s", async (look) => {
    const files = (await fs.readdir(lookDir(look))).filter((f) => f.endsWith(".ts"));
    const code = (await Promise.all(files.map((f) => fs.readFile(path.join(lookDir(look), f), "utf8")))).join("\n");
    const notes = await fs.readFile(path.join(lookDir(look), "CHEATSHEET.md"), "utf8");
    const named = [...notes.matchAll(/`([a-zA-Z]\w*)\(/g)].map((m) => m[1]!);
    expect(named.length).toBeGreaterThan(5);
    const known = (n: string) => new RegExp(`export (const|function|\\{[^}]*)\\b[^;\\n]*\\b${n}\\b`).test(code);
    expect(named.filter((n) => !known(n))).toEqual([]);
  });

  it("leaves a film from before its style was redrawn in the style it was made in", async () => {
    await newFolder(paths, "impasto", tools);
    await fs.writeFile(path.join(paths.work, "LOOK.md"), "how watercolor was painted then");
    await fs.rm(path.join(paths.work, "DRAWING.md"));
    const file = await archive(paths);
    await openArchive(paths, file, "watercolor", tools);
    expect(await builtText(paths.work, "LOOK.md")).toBe("how watercolor was painted then");
    expect((await builtText(paths.work, "DRAWING.md", 60_000))!.trim()).toBe(await fs.readFile(path.join(lookDir("impasto"), "../../ways/3d/DRAWING.md"), "utf8").then((t) => t.trim()));
  });

  it("keeps the style of its own archive, with today's words about it", async () => {
    await newFolder(paths, "impasto", tools);
    await fs.writeFile(path.join(paths.work, "src/look/index.ts"), "the look it was made with");
    await fs.writeFile(path.join(paths.work, "LOOK.md"), "old words");
    const file = await archive(paths);
    await openArchive(paths, file, "impasto", tools);
    expect(await builtText(paths.work, "src/look/index.ts")).toBe("the look it was made with");
    expect(await builtText(paths.work, "LOOK.md")).toContain("Impasto");
  });

  it("comes back from its archive as it was, with today's guide and tools", async () => {
    await newFolder(paths, "style-short", tools);
    await fs.writeFile(path.join(paths.work, "src/films/film/film.ts"), "the film");
    await fs.writeFile(path.join(paths.work, "GUIDE.md"), "an old guide");
    await fs.writeFile(path.join(paths.work, "CHEATSHEET.md"), "the engine it was made with");
    await fs.writeFile(path.join(paths.work, "out/draft.mp4"), "big");
    const file = await archive(paths);
    await fs.writeFile(path.join(paths.work, "src/films/film/film.ts"), "a change that went wrong");
    await openArchive(paths, file, "style-short", tools);
    expect(await builtText(paths.work, "src/films/film/film.ts")).toBe("the film");
    expect(await builtText(paths.work, "GUIDE.md")).toContain("How to make this film");
    expect(await builtText(paths.work, "CHANGES.md")).toContain("Changing a finished film");
    expect(await builtText(paths.work, "CHEATSHEET.md")).toBe("the engine it was made with");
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
