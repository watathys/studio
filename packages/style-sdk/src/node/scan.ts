import type { CheckFinding } from "@lore/shared";
import { CODE_EXTENSIONS, PACK_LIMITS, isAllowedDependency } from "./limits";
import { extensionOf, isAllowedFile, pathProblem, textOf, type PackFile } from "./files";
import { MANIFEST_FILE, parseManifest, type Manifest } from "./manifest";

/** Code with comments blanked out (same length, so line numbers still match). Strings are kept: that is where URLs live. */
export function stripComments(code: string): string {
  const out: string[] = [];
  let i = 0;
  const n = code.length;
  while (i < n) {
    const c = code[i]!;
    const d = code[i + 1];
    if (c === "/" && d === "/") {
      while (i < n && code[i] !== "\n") {
        out.push(" ");
        i++;
      }
    } else if (c === "/" && d === "*") {
      out.push("  ");
      i += 2;
      while (i < n && !(code[i] === "*" && code[i + 1] === "/")) {
        out.push(code[i] === "\n" ? "\n" : " ");
        i++;
      }
      if (i < n) {
        out.push("  ");
        i += 2;
      }
    } else if (c === '"' || c === "'" || c === "`") {
      out.push(c);
      i++;
      // A quote that never closes on its line is not a string (it was a regex or an apostrophe): stop the string there.
      while (i < n && code[i] !== c && (c === "`" || code[i] !== "\n")) {
        if (code[i] === "\\" && i + 1 < n) {
          out.push(code[i]!, code[i + 1]!);
          i += 2;
          continue;
        }
        out.push(code[i]!);
        i++;
      }
      if (i < n && code[i] === c) {
        out.push(c);
        i++;
      }
    } else {
      out.push(c);
      i++;
    }
  }
  return out.join("");
}

interface Rule {
  re: RegExp;
  level: "error" | "warn";
  message: string;
}

const NODE_MODULES = "(?:node:[a-z_/]+|fs|fs/promises|path|os|child_process|net|http|https|http2|crypto|worker_threads|cluster|vm|dns|tls|zlib|stream|url|util|module|readline|v8|inspector|perf_hooks)";

const CODE_RULES: Rule[] = [
  { re: /\beval\s*\(/, level: "error", message: "eval() is not allowed. Styles are data and components, not generated code." },
  { re: /\bnew\s+Function\s*\(|\bFunction\s*\(\s*["'`]/, level: "error", message: "new Function() is not allowed." },
  { re: /\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b|\bEventSource\b|\bsendBeacon\b|\bRTCPeerConnection\b/, level: "error", message: "Network access is not allowed. Everything the style needs must be inside the pack." },
  { re: /\bimportScripts\s*\(|\bnew\s+(?:Shared)?Worker\s*\(|\bnavigator\s*\.\s*serviceWorker\b/, level: "error", message: "Workers are not allowed." },
  { re: /\bimport\s*\(\s*[^"'`\s)]/, level: "error", message: "import() must name its file as a plain string." },
  { re: new RegExp(`\\bfrom\\s*["']${NODE_MODULES}["']|\\brequire\\s*\\(\\s*["']${NODE_MODULES}["']|\\bimport\\s*["']${NODE_MODULES}["']`), level: "error", message: "Node built-ins (fs, child_process, net...) are not available to a style." },
  { re: /\bprocess\s*\.\s*(?:env|exit|binding|mainModule|cwd|kill|dlopen)\b/, level: "error", message: "process is not available to a style." },
  { re: /["'`]https?:\/\/(?!www\.w3\.org\/)/, level: "error", message: "Remote URLs are not allowed. Put the picture or font in the repo and import it." },
  { re: /\bMath\s*\.\s*random\s*\(/, level: "error", message: "Math.random() makes frames differ from one render to the next (flicker). Use random(seed) from remotion." },
  { re: /\bDate\s*\.\s*now\s*\(|\bnew\s+Date\s*\(\s*\)|\bperformance\s*\.\s*now\s*\(/, level: "error", message: "The current time makes frames differ from one render to the next. Derive everything from useCurrentFrame()." },
  { re: /<script[\s>]/i, level: "error", message: "<script> is not allowed." },
  { re: /\bdocument\s*\.\s*(?:cookie|write|domain)\b|\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|\bwindow\s*\.\s*open\s*\(|\blocation\s*\.\s*(?:href|assign|replace)\s*=?/, level: "warn", message: "Touches the page, storage or location. A style should only draw." },
  { re: /\brequestAnimationFrame\s*\(|\bsetInterval\s*\(|\bsetTimeout\s*\(/, level: "warn", message: "Timers do not follow video frames. Use useCurrentFrame() and interpolate()." },
  { re: /\banimation\s*:|\btransition\s*:|@keyframes/, level: "warn", message: "CSS animations and transitions do not follow video frames and will flicker or freeze in the render. Animate from useCurrentFrame()." },
  { re: /dangerouslySetInnerHTML/, level: "warn", message: "dangerouslySetInnerHTML: the reviewer will look at what goes in." },
];

const SVG_RULES: Rule[] = [
  { re: /<script[\s>]/i, level: "error", message: "SVG with <script>." },
  { re: /\son[a-z]+\s*=/i, level: "error", message: "SVG with an event handler (onclick, onload...)." },
  { re: /<foreignObject/i, level: "error", message: "SVG with <foreignObject>." },
  { re: /javascript:/i, level: "error", message: "SVG with a javascript: link." },
  { re: /(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/|file:)/i, level: "error", message: "SVG linking to an outside file." },
  { re: /url\(\s*["']?\s*(?:https?:|\/\/|file:)/i, level: "error", message: "SVG referring to an outside file." },
  { re: /@import/i, level: "error", message: "SVG with @import." },
  { re: /animation|<animate|<set\s/i, level: "warn", message: "Animated SVG does not follow video frames. Animate from useCurrentFrame()." },
];

/**
 * Tests and the Remotion Studio entry run on the creator's machine only. They are never part of the built style (the
 * build refuses any import that would pull them in), so the code rules do not apply to them.
 */
export const isToolingFile = (p: string) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(p) || p.startsWith("studio/");

function lineOf(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text[i] === "\n") line++;
  return line;
}

function applyRules(path: string, text: string, rules: Rule[], out: CheckFinding[]) {
  for (const rule of rules) {
    const m = rule.re.exec(text);
    if (m) out.push({ level: rule.level, where: `${path}:${lineOf(text, m.index)}`, message: rule.message });
  }
}

const startsWith = (b: Uint8Array, ...bytes: number[]) => bytes.every((x, i) => b[i] === x);
const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.slice(from, to));

/** Does the file's content match what its extension claims? (An exe renamed .png is not a picture.) */
export function contentMatchesExtension(ext: string, b: Uint8Array): boolean {
  switch (ext) {
    case ".png": return startsWith(b, 0x89, 0x50, 0x4e, 0x47);
    case ".jpg":
    case ".jpeg": return startsWith(b, 0xff, 0xd8, 0xff);
    case ".webp": return ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP";
    case ".woff2": return ascii(b, 0, 4) === "wOF2";
    case ".woff": return ascii(b, 0, 4) === "wOFF";
    case ".ttf": return startsWith(b, 0, 1, 0, 0) || ascii(b, 0, 4) === "true";
    case ".otf": return ascii(b, 0, 4) === "OTTO";
    default: return true;
  }
}

/**
 * The static checks on a pack's files: names and sizes, file types matching their content, no dangerous code, no
 * outside URLs, only the packages the sandbox has. Pure: nothing is run. Returns the manifest when it is readable.
 */
export function scanPack(files: PackFile[]): { findings: CheckFinding[]; manifest: Manifest | null } {
  const findings: CheckFinding[] = [];
  const err = (message: string, where?: string) => findings.push({ level: "error", message, where });

  if (files.length > PACK_LIMITS.files) err(`${files.length} files; the limit is ${PACK_LIMITS.files}.`);
  let total = 0;
  for (const f of files) {
    total += f.bytes.length;
    const bad = pathProblem(f.path);
    if (bad) err(bad, f.path);
    else if (!isAllowedFile(f.path)) err("This kind of file is not allowed in a pack.", f.path);
    else if (f.bytes.length > PACK_LIMITS.fileBytes) err(`Over ${PACK_LIMITS.fileBytes / 1024 / 1024} MB.`, f.path);
    else if (!contentMatchesExtension(extensionOf(f.path), f.bytes)) err(`The content is not a real ${extensionOf(f.path)} file.`, f.path);
  }
  if (total > PACK_LIMITS.totalBytes) err(`The files add up to ${(total / 1024 / 1024).toFixed(0)} MB; the limit is ${PACK_LIMITS.totalBytes / 1024 / 1024} MB.`);

  const manifestFile = files.find((f) => f.path === MANIFEST_FILE);
  let manifest: Manifest | null = null;
  if (!manifestFile) err(`${MANIFEST_FILE} is missing from the root of the pack.`);
  else {
    const parsed = parseManifest(textOf(manifestFile));
    if (parsed.ok) manifest = parsed.manifest;
    else for (const p of parsed.problems) err(p, MANIFEST_FILE);
  }
  if (manifest && !files.some((f) => f.path === manifest!.entry)) err(`The entry file ${manifest.entry} is not in the pack.`, MANIFEST_FILE);

  for (const f of files) {
    const ext = extensionOf(f.path);
    if (CODE_EXTENSIONS.has(ext) && isToolingFile(f.path)) continue;
    if (CODE_EXTENSIONS.has(ext)) applyRules(f.path, stripComments(textOf(f)), CODE_RULES, findings);
    else if (ext === ".svg") applyRules(f.path, textOf(f), SVG_RULES, findings);
    else if (f.path === "package.json") {
      try {
        const pkg = JSON.parse(textOf(f)) as Record<string, unknown>;
        for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
          const deps = pkg[field];
          if (deps && typeof deps === "object") {
            for (const name of Object.keys(deps)) {
              if (!isAllowedDependency(name)) err(`"${name}" is not available. A pack can only use react, remotion and @lore/style-sdk (the sandbox has no network).`, `package.json ${field}`);
            }
          }
        }
      } catch {
        findings.push({ level: "warn", message: "package.json is not valid JSON.", where: "package.json" });
      }
    }
  }
  return { findings, manifest };
}

/** Findings about lore-style.json itself (shown under the manifest check; everything else under the files and code scan). */
export const isManifestFinding = (f: CheckFinding) => f.where === MANIFEST_FILE || /lore-style\.json/.test(f.message);

/** The reference frames a pack names that are not in the pack. */
export function missingFiles(wanted: string[], files: PackFile[]): string[] {
  const have = new Set(files.map((f) => f.path));
  return wanted.filter((p) => !have.has(p.replace(/^\.\//, "")));
}
