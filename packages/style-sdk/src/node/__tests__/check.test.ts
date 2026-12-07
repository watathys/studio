import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bundlePack } from "../bundle";
import { checkPack } from "../check";
import { formatResult } from "../cli-format";
import { CheckResultSchema } from "../result";
import { judgeStills, minStillBytes, stillFrames, type StillRecord } from "../stills";
import { hookPart } from "@lore/shared";
import { catalogOf } from "../../resolve";
import { sampleShotLists } from "../../samples";
import { definition } from "../../__tests__/fixtures";

let tmp: string;
beforeAll(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "style-sdk-test-"));
});
afterAll(async () => {
  await fs.rm(tmp, { recursive: true, force: true });
});

async function makePack(name: string, files: Record<string, string>): Promise<string> {
  const dir = path.join(tmp, name);
  for (const [p, text] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(dir, p)), { recursive: true });
    await fs.writeFile(path.join(dir, p), text);
  }
  return dir;
}

const manifest = (slug = "fx") => JSON.stringify({ name: "Fixture", slug, kind: "2d" });
const GUIDE = definition().guideMd;
const comp = "const C = () => null;";
const list = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `{ id: "${prefix}_${i + 1}", description: "The ${prefix} ${i + 1}.", Component: C }`).join(",");
const validPack = (slug = "fx", extra = "") => `
import { defineStylePack } from "@lore/style-sdk";
${comp}
export default defineStylePack({ slug: "${slug}", kind: "2d", guideMd: ${JSON.stringify(GUIDE)}, sets: [${list("set", 2)}], characters: [${list("char", 1)}], ${extra} });
`;

const stage = (r: Awaited<ReturnType<typeof checkPack>>, name: string) => r.stages.find((s) => s.name === name)!;
const run = (dir: string, opts: { skipRender?: boolean } = { skipRender: true }) => checkPack({ srcDir: dir, outDir: path.join(dir, ".out"), ...opts });

describe("bundlePack", () => {
  it("builds a valid pack, in both targets, and inlines pictures", async () => {
    const dir = await makePack("b-ok", {
      "lore-style.json": manifest(),
      "src/pack.tsx": `import img from "./a.png";\nexport const x = img;\n${validPack()}`,
      "src/a.png": "x",
    });
    for (const target of ["browser", "node"] as const) {
      const r = await bundlePack({ srcDir: dir, entry: "src/pack.tsx", outFile: path.join(tmp, `b-ok-${target}.js`), target });
      expect(r.ok, JSON.stringify(r)).toBe(true);
    }
    const code = await fs.readFile(path.join(tmp, "b-ok-browser.js"), "utf8");
    expect(code).toContain("data:image/png");
    expect(code).toMatch(/from "react\/jsx-runtime"|from "@lore\/style-sdk"/); // externals stay external
  }, 30_000);

  it("refuses imports outside the pack and packages the sandbox does not have", async () => {
    await fs.writeFile(path.join(tmp, "outside.ts"), "export const secret = 1;");
    const dir = await makePack("b-bad", { "src/a.ts": 'import { secret } from "../../outside";\nexport default secret;', "src/b.ts": 'import _ from "lodash";\nexport default _;', "src/c.ts": 'import fs from "node:fs";\nexport default fs;' });
    const outside = await bundlePack({ srcDir: dir, entry: "src/a.ts", outFile: path.join(tmp, "x1.js"), target: "browser" });
    expect(!outside.ok && outside.errors.join(" ")).toMatch(/outside the pack folder/);
    const lodash = await bundlePack({ srcDir: dir, entry: "src/b.ts", outFile: path.join(tmp, "x2.js"), target: "browser" });
    expect(!lodash.ok && lodash.errors.join(" ")).toMatch(/"lodash" is not available/);
    const node = await bundlePack({ srcDir: dir, entry: "src/c.ts", outFile: path.join(tmp, "x3.js"), target: "node" });
    expect(!node.ok && node.errors.join(" ")).toMatch(/"node:fs" is not available/);
  });

  it("refuses an entry outside the pack", async () => {
    const dir = await makePack("b-entry", { "src/a.ts": "" });
    const r = await bundlePack({ srcDir: dir, entry: "../x.ts", outFile: path.join(tmp, "x4.js"), target: "browser" });
    expect(r.ok).toBe(false);
  });
});

describe("checkPack (without rendering)", () => {
  it("builds and loads a valid pack, writes result.json that parses, and is not 'ok' until it has rendered", async () => {
    const dir = await makePack("c-ok", { "lore-style.json": manifest(), "src/pack.tsx": validPack() });
    const r = await run(dir);
    expect(stage(r, "static").status).toBe("passed");
    expect(stage(r, "build").status).toBe("passed");
    expect(stage(r, "render").status).toBe("skipped");
    expect(r.pack?.slug).toBe("fx");
    expect(r.ok).toBe(false);
    const written = CheckResultSchema.parse(JSON.parse(await fs.readFile(path.join(dir, ".out/result.json"), "utf8")));
    expect(written.pack?.catalog.sets).toHaveLength(2);
    expect(await fs.readFile(path.join(dir, ".out/index.html"), "utf8")).toContain("Fixture");
    expect(formatResult(r)).toContain("Not ready yet");
    // no build leftovers
    expect((await fs.readdir(path.join(dir, ".out"))).sort()).toEqual(["index.html", "pack.js", "result.json"]);
  }, 30_000);

  it("stops at the static scan when the code is dangerous, and does not run it", async () => {
    const dir = await makePack("c-evil", {
      "lore-style.json": manifest(),
      "src/pack.tsx": `await fetch("https://evil.example");\nawait import("node:fs");\n${validPack()}`,
    });
    const r = await run(dir);
    expect(stage(r, "static").status).toBe("failed");
    expect(stage(r, "build").status).toBe("skipped");
    expect(r.pack).toBeNull();
  });

  it("reports an invalid definition in plain words", async () => {
    const dir = await makePack("c-invalid", {
      "lore-style.json": manifest(),
      "src/pack.tsx": `import { defineStylePack } from "@lore/style-sdk";\n${comp}\nexport default defineStylePack({ slug: "fx", kind: "2d", guideMd: "short", sets: [${list("set", 1)}], characters: [] });`,
    });
    const r = await run(dir);
    const messages = stage(r, "manifest").findings.map((f) => f.message).join("\n");
    expect(stage(r, "manifest").status).toBe("failed");
    expect(messages).toMatch(/catalog\.sets: needs at least 2/);
    expect(messages).toMatch(/catalog\.characters: needs at least 1/);
    expect(messages).toMatch(/guideMd: write at least/);
    expect(stage(r, "render").status).toBe("skipped");
  }, 30_000);

  it("reports an entry that does not export a style", async () => {
    const dir = await makePack("c-noexport", { "lore-style.json": manifest(), "src/pack.tsx": "export default { hello: 1 };" });
    const r = await run(dir);
    expect(stage(r, "manifest").findings.map((f) => f.message).join()).toMatch(/export default defineStylePack/);
  });

  it("reports code that throws while loading", async () => {
    const dir = await makePack("c-throws", { "lore-style.json": manifest(), "src/pack.tsx": 'throw new Error("boom");' });
    const r = await run(dir);
    expect(stage(r, "manifest").findings.map((f) => f.message).join()).toMatch(/failed while loading: boom/);
  });

  it("reports a manifest that does not match the definition, and missing reference frames", async () => {
    const dir = await makePack("c-mismatch", {
      "lore-style.json": manifest("other"),
      "src/pack.tsx": validPack("fx", 'referenceFrames: ["references/missing.png"],'),
    });
    const m = stage(await run(dir), "manifest").findings.map((f) => f.message).join("\n");
    expect(m).toMatch(/slug is "other" here but "fx"/);
    expect(m).toMatch(/references\/missing.png is not in the pack/);
  });

  it("flags a logo-named file in the logo stage and still runs it when the build fails", async () => {
    const dir = await makePack("c-logo", { "lore-style.json": manifest(), "src/pack.tsx": "throw new Error('x')", "src/nike-logo.svg": "<svg xmlns='http://www.w3.org/2000/svg'/>" });
    const r = await run(dir);
    expect(stage(r, "logos").status).toBe("failed");
  });

  it("caps what a hostile pack can put in the result", async () => {
    const dir = await makePack("c-flood", { "lore-style.json": manifest(), "src/pack.tsx": Array.from({ length: 300 }, (_, i) => `eval("${i}");`).join("\n") });
    const r = await run(dir);
    expect(stage(r, "static").findings.length).toBeLessThanOrEqual(100);
    expect(() => CheckResultSchema.parse(r)).not.toThrow();
  });
});

describe("judging stills", () => {
  const still = (over: Partial<StillRecord>): StillRecord => ({ file: "stills/a.png", sample: "story", hook: "A", frame: 0, label: "A1", bytes: 100_000, hash: "h", ...over });
  const distinct = (n: number) => Array.from({ length: n }, (_, i) => still({ label: `s${i}`, hash: `h${i}` }));

  it("passes varied frames", () => expect(judgeStills(distinct(8), 0.5)).toEqual([]));
  it("fails blank frames", () => {
    const f = judgeStills([...distinct(3), still({ label: "blank", hash: "z", bytes: 800 })], 0.5);
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ level: "error", where: "story blank" });
  });
  it("scales the blank threshold with the resolution", () => expect(minStillBytes(0.5)).toBeGreaterThan(minStillBytes(0.25) * 3));
  it("fails when most frames are identical", () => {
    const f = judgeStills(Array.from({ length: 10 }, (_, i) => still({ label: `s${i}`, hash: i < 7 ? "same" : `d${i}` })), 0.5);
    expect(f.some((x) => x.level === "error" && /pixel-identical/.test(x.message))).toBe(true);
  });
  it("warns on two neighbouring shots that look the same", () => {
    const f = judgeStills([...distinct(6), still({ label: "dup1", hash: "dup" }), still({ label: "dup2", hash: "dup" })], 0.5);
    expect(f.filter((x) => x.level === "warn")).toHaveLength(1);
  });
  it("picks a frame for every shot of hook A and one for each other hook", () => {
    const sample = sampleShotLists({ catalog: catalogOf(definition()), heldProps: ["prop_2"], worldProps: ["prop_1"] })[0]!;
    const frames = stillFrames(sample);
    const expected = sample.shotList.shots.filter((x) => x.part === hookPart("A") || x.part === "body").length;
    expect(frames.filter((f) => f.hook === "A")).toHaveLength(expected);
    expect(frames.filter((f) => f.hook !== "A").map((f) => f.hook)).toEqual(["B", "C", "D", "E"]);
    expect(Math.max(...frames.map((f) => f.frame))).toBeLessThan(sample.shotList.hookLength.A! + 1000);
  });
});
