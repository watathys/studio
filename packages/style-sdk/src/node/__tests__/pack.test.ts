import { describe, expect, it } from "vitest";
import { zipSync } from "fflate";
import { packZip, safeUnzip, stripWrapperFolder } from "../zip";
import { scanPack, stripComments, contentMatchesExtension, missingFiles } from "../scan";
import { scanBrandText, brandIn } from "../brands";
import { parseManifest } from "../manifest";
import { pathProblem, type PackFile } from "../files";
import { PACK_LIMITS } from "../limits";

const enc = (s: string) => new TextEncoder().encode(s);
const file = (path: string, text: string): PackFile => ({ path, bytes: enc(text) });
const manifest = file("lore-style.json", JSON.stringify({ name: "Test", slug: "test", kind: "2d" }));
const good = [manifest, file("src/pack.tsx", "export default 1;")];
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);

describe("manifest", () => {
  it("accepts a good manifest and defaults the entry", () => {
    const r = parseManifest(JSON.stringify({ name: "Test", slug: "test-1", kind: "2d" }));
    expect(r.ok && r.manifest.entry).toBe("src/pack.tsx");
  });
  it.each([
    [{ name: "x", slug: "Bad Slug", kind: "2d" }],
    [{ name: "x", slug: "x", kind: "4d" }],
    [{ name: "x", slug: "x", kind: "2d", entry: "../outside.ts" }],
    [{ name: "x", slug: "x", kind: "2d", entry: "/abs/pack.ts" }],
    [{ name: "x", slug: "x", kind: "2d", entry: "pack.exe" }],
    [{ name: "x", slug: "x", kind: "2d", extra: 1 }],
  ])("rejects %j", (m) => expect(parseManifest(JSON.stringify(m)).ok).toBe(false));
  it("rejects text that is not JSON", () => expect(parseManifest("{").ok).toBe(false));
});

describe("paths", () => {
  it.each(["../x.ts", "/etc/passwd", "a/../b.ts", "a\\b.ts", "C:/x.ts", ".env", "src/.env.local", "a//b.ts", "x.node", "a\0b.ts", ""])("refuses %j", (p) => expect(pathProblem(p)).not.toBeNull());
  it("allows normal paths", () => expect(pathProblem("src/sets/market.tsx")).toBeNull());
});

describe("zip", () => {
  it("round-trips and is deterministic", () => {
    const a = packZip([file("b.ts", "2"), file("a.ts", "1")]);
    const b = packZip([file("a.ts", "1"), file("b.ts", "2")]);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    const r = safeUnzip(a);
    expect(r.ok && r.files.map((f) => f.path)).toEqual(["a.ts", "b.ts"]);
  });
  it("refuses path traversal, absolute paths and disallowed types", () => {
    for (const name of ["../evil.ts", "/abs.ts", "a/../../b.ts", "run.sh", "bin.exe", "lib.node", ".env"]) {
      const r = safeUnzip(zipSync({ [name]: enc("x") }));
      expect(r.ok, name).toBe(false);
    }
  });
  it("refuses a zip bomb from its headers, without inflating it", () => {
    const big = new Uint8Array(PACK_LIMITS.fileBytes + 1);
    const r = safeUnzip(zipSync({ "src/big.json": big }));
    expect(r.ok).toBe(false);
    const many: Record<string, Uint8Array> = {};
    for (let i = 0; i < 6; i++) many[`f${i}.json`] = new Uint8Array(PACK_LIMITS.fileBytes - 10);
    const r2 = safeUnzip(zipSync(many));
    expect(r2.ok).toBe(false);
    expect(!r2.ok && r2.problems.join(" ")).toMatch(/uncompressed/);
  });
  it("refuses too many files", () => {
    const many: Record<string, Uint8Array> = {};
    for (let i = 0; i <= PACK_LIMITS.files; i++) many[`f${i}.txt`] = enc("x");
    expect(safeUnzip(zipSync(many)).ok).toBe(false);
  });
  it("refuses a file that is not a zip, and an empty zip", () => {
    expect(safeUnzip(enc("not a zip")).ok).toBe(false);
    expect(safeUnzip(zipSync({})).ok).toBe(false);
  });
  it("ignores what comes along when a folder is zipped", () => {
    const r = safeUnzip(zipSync({ "__MACOSX/._a.ts": enc("x"), ".DS_Store": enc("x"), ".gitignore": enc("x"), ".git/config": enc("x"), "node_modules/x/index.js": enc("x"), "pnpm-lock.yaml": enc("x"), "debug.log": enc("x"), "a.ts": enc("1") }));
    expect(r.ok && r.files.map((f) => f.path)).toEqual(["a.ts"]);
  });
  it("removes a single wrapper folder", () => {
    expect(stripWrapperFolder([file("my/a.ts", "1"), file("my/src/b.ts", "2")]).map((f) => f.path)).toEqual(["a.ts", "src/b.ts"]);
    expect(stripWrapperFolder([file("a.ts", "1"), file("my/b.ts", "2")]).map((f) => f.path)).toEqual(["a.ts", "my/b.ts"]);
  });
});

describe("stripComments", () => {
  it("blanks comments, keeps strings and line numbers", () => {
    const code = 'const a = 1; // fetch("x")\n/* eval(1)\n*/ const b = "// not a comment";\n';
    const out = stripComments(code);
    expect(out).toHaveLength(code.length);
    expect(out.split("\n")).toHaveLength(code.split("\n").length);
    expect(out).not.toMatch(/fetch|eval/);
    expect(out).toContain('"// not a comment"');
  });
  it("survives an apostrophe or a regex with a quote", () => {
    expect(stripComments("const re = /\"/; // c\nfetch('u')")).toContain("fetch");
  });
});

const errors = (files: PackFile[]) => scanPack(files).findings.filter((f) => f.level === "error");

describe("scanPack", () => {
  it("passes a clean pack and returns the manifest", () => {
    const r = scanPack(good);
    expect(r.findings).toEqual([]);
    expect(r.manifest?.slug).toBe("test");
  });
  it("needs the manifest and the entry", () => {
    expect(errors([file("src/pack.tsx", "")]).some((f) => /lore-style.json is missing/.test(f.message))).toBe(true);
    expect(errors([manifest]).some((f) => /entry file/.test(f.message))).toBe(true);
  });
  it.each([
    ["eval", 'eval("1")'],
    ["new Function", 'new Function("return 1")'],
    ["fetch", 'fetch("/x")'],
    ["XMLHttpRequest", "new XMLHttpRequest()"],
    ["WebSocket", "new WebSocket(u)"],
    ["Worker", "new Worker(u)"],
    ["dynamic import", "import(name)"],
    ["node fs", 'import fs from "node:fs"'],
    ["require child_process", 'require("child_process")'],
    ["process.env", "process.env.SECRET"],
    ["remote url", 'const u = "https://evil.example/x.png"'],
    ["Math.random", "Math.random()"],
    ["Date.now", "Date.now()"],
    ["new Date()", "new Date()"],
    ["script tag", "<script>x</script>"],
  ])("blocks %s", (_n, code) => {
    expect(errors([manifest, file("src/pack.tsx", code)]).length).toBeGreaterThan(0);
  });
  it("is fine with the w3 svg namespace, seeded random, and dangerous words in comments", () => {
    const code = 'import { random } from "remotion";\n// fetch(), eval(), Math.random()\nconst ns = "http://www.w3.org/2000/svg"; random("x");';
    expect(errors([manifest, file("src/pack.tsx", code)])).toEqual([]);
  });
  it("warns, not errors, on timers and css animation", () => {
    const r = scanPack([manifest, file("src/pack.tsx", "setTimeout(f, 1); const s = { animation: 'x 1s' };")]);
    expect(r.findings.filter((f) => f.level === "error")).toEqual([]);
    expect(r.findings.filter((f) => f.level === "warn").length).toBe(2);
  });
  it("does not apply the code rules to tests and the studio entry (they never ship in the build)", () => {
    expect(errors([...good, file("src/pack.test.ts", 'import fs from "node:fs"; process.env.X; fetch("u")'), file("studio/entry.tsx", "process.cwd()")])).toEqual([]);
  });
  it("reports the line", () => {
    const f = errors([manifest, file("src/pack.tsx", "a\nb\nfetch('x')")])[0]!;
    expect(f.where).toBe("src/pack.tsx:3");
  });
  it("checks svg", () => {
    expect(errors([...good, file("a.svg", '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>')])).toEqual([]);
    for (const svg of ['<svg><script>1</script></svg>', '<svg onload="x()"></svg>', '<svg><image href="https://x/y.png"/></svg>', '<svg><foreignObject/></svg>', "<svg><style>@import url(x)</style></svg>", '<svg><rect style="fill:url(https://x/a)"/></svg>']) {
      expect(errors([...good, file("a.svg", svg)]).length, svg).toBeGreaterThan(0);
    }
  });
  it("checks that files are what they say", () => {
    expect(errors([...good, { path: "a.png", bytes: PNG }])).toEqual([]);
    expect(errors([...good, file("a.png", "MZ not a png")]).length).toBe(1);
    expect(contentMatchesExtension(".jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(contentMatchesExtension(".woff2", enc("wOF2"))).toBe(true);
    expect(contentMatchesExtension(".woff2", enc("nope"))).toBe(false);
  });
  it("refuses file types and bad names", () => {
    expect(errors([...good, file("run.sh", "x")]).length).toBeGreaterThan(0);
    expect(errors([...good, file(".env", "KEY=1")]).length).toBeGreaterThan(0);
  });
  it("limits what package.json may depend on", () => {
    const ok = file("package.json", JSON.stringify({ dependencies: { react: "18", remotion: "4", "@lore/style-sdk": "*" }, devDependencies: { typescript: "5", "@types/react": "18" } }));
    expect(errors([...good, ok])).toEqual([]);
    const bad = file("package.json", JSON.stringify({ dependencies: { lodash: "4", "left-pad": "1" } }));
    expect(errors([...good, bad]).length).toBe(2);
  });
  it("finds reference frames that are missing", () => {
    expect(missingFiles(["references/a.png", "./references/b.png"], [{ path: "references/a.png", bytes: PNG }])).toEqual(["./references/b.png"]);
  });
});

describe("brands", () => {
  it("finds brands as whole words only", () => {
    expect(brandIn("a Nike shoe")).toBe("nike");
    expect(brandIn("McDonald's")).toBe("mcdonald");
    expect(brandIn("a bunch of Pineapples in a shop, and Mikey")).toBeNull();
    expect(brandIn("the apple, the shell, the target")).toBeNull();
  });
  it("errors on a logo file, warns on a plain mention", () => {
    const f = scanBrandText([
      { path: "src/assets/nike-logo.svg", bytes: enc("<svg/>") },
      { path: "src/assets/sign.svg", bytes: enc('<svg><text>Uniqlo</text></svg>') },
      { path: "src/assets/my-logo.svg", bytes: enc("<svg/>") },
      { path: "src/clean.svg", bytes: enc("<svg/>") },
    ]);
    expect(f.find((x) => x.where === "src/assets/nike-logo.svg")?.level).toBe("error");
    expect(f.find((x) => x.where === "src/assets/sign.svg")?.level).toBe("warn");
    expect(f.find((x) => x.where === "src/assets/my-logo.svg")?.level).toBe("warn");
    expect(f.find((x) => x.where === "src/clean.svg")).toBeUndefined();
  });
  it("warns on a brand in code text", () => {
    const f = scanBrandText([{ path: "src/pack.tsx", bytes: enc('const sign = "STARBUCKS";') }]);
    expect(f[0]?.level).toBe("warn");
  });
});
