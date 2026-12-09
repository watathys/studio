import { describe, expect, it } from "vitest";
import type { Requester, Resolver } from "../net/public-fetch";
import { chunkUrls, MAX_APP_CHARS, readAppText, scriptUrls, textFromScript } from "../sources/app-text";
import { readWebsite } from "../sources/website";

const dns: Resolver = async () => [{ address: "93.184.216.34", family: 4 }];

/** What React's JSX runtime compiles a landing page to, with the code noise a real bundle carries. */
const BUNDLE = [
  'import{r}from"./vendor-a1.js";const n=50;',
  'r.jsx("h1",{className:"text-4xl font-bold tracking-tight md:text-6xl",children:"Turn your notes into podcasts"}),',
  'r.jsx("p",{children:"Paste a Quizlet. Hit play. Pass the exam."}),',
  'r.jsx("input",{type:"url",placeholder:"Paste your Quizlet link here"}),',
  'r.jsxs("span",{children:["Used by students from over ",n," colleges"]}),',
  'r.jsx("p",{children:"It\\u2019s like having a tutor explain your notes"}),',
  'r.jsx("p",{children:"Scott says \\"hi\\" and asks you a question"}),',
  'r.jsx("button",{children:"Go"}),',
  'r.jsx("h2",{children:"Turn your notes into podcasts"}),',
  'const steps=[{title:"Paste your Quizlet",description:"Drop a link or paste your notes and we write the episode."}];',
  'throw new Error("Cannot read properties of undefined (reading map)");',
  'fetch("https://api.junbi.example/v1/generate the podcast now");',
  'const k={children:"flex items-center gap-2 rounded-xl px-4 py-2"};',
  'const s=$.template(`<section><h2>Plans for every class</h2><p>Your first set is free.</p></section>`);',
  'const o=()=>import("./Pricing-x9.js");',
].join("");

describe("textFromScript", () => {
  const lines = textFromScript(BUNDLE);

  it("keeps the words written for people: text, text props and data", () => {
    expect(lines).toEqual(
      expect.arrayContaining([
        "Turn your notes into podcasts",
        "Paste a Quizlet. Hit play. Pass the exam.",
        "Paste your Quizlet link here",
        "Used by students from over",
        "It’s like having a tutor explain your notes",
        'Scott says "hi" and asks you a question',
        "Paste your Quizlet",
        "Drop a link or paste your notes and we write the episode.",
      ]),
    );
  });

  it("reads HTML written into template strings", () => {
    expect(lines).toEqual(expect.arrayContaining(["Plans for every class", "Your first set is free."]));
  });

  it("leaves out code: error messages, addresses, class lists and lone words", () => {
    const all = lines.join("\n");
    expect(all).not.toMatch(/Cannot read properties|https?:|items-center|^Go$/m);
  });

  it("keeps each line once, in the order it appears", () => {
    expect(lines.filter((l) => l === "Turn your notes into podcasts")).toHaveLength(1);
    expect(lines.indexOf("Turn your notes into podcasts")).toBeLessThan(lines.indexOf("Paste your Quizlet link here"));
  });
});

describe("scriptUrls and chunkUrls", () => {
  const home = new URL("https://junbi.example/");

  it("takes the site's own scripts, module scripts first, and skips other hosts", () => {
    const html =
      '<script async src="https://www.googletagmanager.com/gtag/js?id=G-1"></script>' +
      '<script src="/registerSW.js"></script>' +
      '<script type="module" crossorigin src="/assets/index-Z7.js"></script>' +
      '<link rel="modulepreload" href="/assets/App-Io.js">';
    expect(scriptUrls(html, home).map(String)).toEqual([
      "https://junbi.example/assets/index-Z7.js",
      "https://junbi.example/assets/App-Io.js",
      "https://junbi.example/registerSW.js",
    ]);
  });

  it("follows the chunks a script loads, on the same host only", () => {
    const from = new URL("https://junbi.example/assets/index-Z7.js");
    const js = 'import("./App-Io.js");import("./web-B6.js");const u="https://cdn.other.example/x.js";import("/assets/Pricing-q.js")';
    expect(chunkUrls(js, from).map(String)).toEqual([
      "https://junbi.example/assets/App-Io.js",
      "https://junbi.example/assets/web-B6.js",
      "https://junbi.example/assets/Pricing-q.js",
    ]);
  });
});

/** A single-page app: an empty shell whose words are all in its scripts. */
const SHELL =
  '<html><head><title>Junbi</title><meta name="description" content="Convert your study notes into podcasts.">' +
  '<script type="module" src="/assets/index-Z7.js"></script></head><body><div id="root">Loading Junbi...</div></body></html>';

function spa(files: Record<string, string>, seen: string[] = []): Requester {
  return async (url) => {
    seen.push(url.toString());
    if (url.pathname === "/" || !url.pathname.endsWith(".js")) return { status: 200, headers: { "content-type": "text/html" }, body: SHELL };
    const body = files[url.pathname];
    return body === undefined
      ? { status: 404, headers: { "content-type": "text/html" }, body: "" }
      : { status: 200, headers: { "content-type": "application/javascript; charset=utf-8" }, body };
  };
}

describe("readAppText", () => {
  it("reads the entry script and the chunks it loads", async () => {
    const request = spa({ "/assets/index-Z7.js": 'import("./App-Io.js")', "/assets/App-Io.js": BUNDLE });
    const doc = await readAppText(new URL("https://junbi.example/"), SHELL, { resolve: dns, request });
    expect(doc?.kind).toBe("page");
    expect(doc?.url).toBe("https://junbi.example/assets/index-Z7.js");
    expect(doc?.text).toContain("Paste a Quizlet. Hit play. Pass the exam.");
    expect(doc!.text.length).toBeLessThanOrEqual(MAX_APP_CHARS);
  });

  it("returns nothing when the scripts hold no words for people", async () => {
    const request = spa({ "/assets/index-Z7.js": "const a=1;export{a};" });
    expect(await readAppText(new URL("https://junbi.example/"), SHELL, { resolve: dns, request })).toBeNull();
  });

  it("gives up on a script it cannot fetch and still reads the rest", async () => {
    const request = spa({ "/assets/index-Z7.js": 'import("./Missing.js");import("./App-Io.js")', "/assets/App-Io.js": BUNDLE });
    const doc = await readAppText(new URL("https://junbi.example/"), SHELL, { resolve: dns, request });
    expect(doc?.text).toContain("Turn your notes into podcasts");
  });
});

describe("readWebsite on a single-page app", () => {
  it("reads the words from the site's scripts instead of failing", async () => {
    const request = spa({ "/assets/index-Z7.js": 'import("./App-Io.js")', "/assets/App-Io.js": BUNDLE });
    const out = await readWebsite("https://junbi.example/", { resolve: dns, request });
    expect(out.docs.map((d) => d.text).join("\n")).toContain("Turn your notes into podcasts");
  });

  it("does not fetch scripts when the pages already have enough words", async () => {
    const seen: string[] = [];
    const page = `<html><body><p>${"We make study podcasts from your notes. ".repeat(12)}</p><script type="module" src="/assets/index-Z7.js"></script></body></html>`;
    const request: Requester = async (url) => {
      seen.push(url.toString());
      return { status: url.pathname === "/" ? 200 : 404, headers: { "content-type": "text/html" }, body: url.pathname === "/" ? page : "" };
    };
    await readWebsite("https://a.example/", { resolve: dns, request });
    expect(seen.some((u) => u.endsWith(".js"))).toBe(false);
  });
});
