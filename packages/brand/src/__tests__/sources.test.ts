import { generateKeyPairSync } from "node:crypto";
import type { SourceDoc } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { SourceError, type Requester, type Resolver } from "../net/public-fetch";
import { fitSources } from "../sources/bundle";
import { chooseDocPaths, exchangeUserCode, installationToken, readRepo, readRepoReport, userInstallations } from "../sources/github";
import { createAppJwt, signInstallState, verifyInstallState } from "../sources/github-auth";
import { choosePages, readWebsite } from "../sources/website";

const dns: Resolver = async () => [{ address: "93.184.216.34", family: 4 }];
const site = (pages: Record<string, string>): Requester => async (url) => {
  const body = pages[url.toString()];
  return body === undefined
    ? { status: 404, headers: { "content-type": "text/html" }, body: "" }
    : { status: 200, headers: { "content-type": "text/html" }, body };
};
const html = (title: string, text: string, links = "") => `<html><head><title>${title}</title></head><body><h1>${title}</h1><p>${text}</p>${links}</body></html>`;
const LONG = "We make a deck of dirty soda recipe cards that you can use at home. ".repeat(6);

describe("readWebsite", () => {
  it("reads the home page plus pricing and about, marking the pricing page", async () => {
    const out = await readWebsite("https://homesodabar.com/", {
      resolve: dns,
      request: site({
        "https://homesodabar.com/": html("Home", LONG, '<a href="/pricing">Pricing</a><a href="/about">About</a>'),
        "https://homesodabar.com/pricing": html("Pricing", "The deck costs twenty five dollars and ships worldwide from our home. " + LONG),
        "https://homesodabar.com/about": html("About", "Made by Thys, a student who loved soda. " + LONG),
      }),
    });
    expect(out.docs.map((d) => [d.kind, new URL(d.url).pathname])).toEqual([["page", "/"], ["pricing", "/pricing"], ["page", "/about"]]);
    expect(out.skipped.sort()).toEqual(["https://homesodabar.com/docs", "https://homesodabar.com/faq"]);
  });

  it("does not take a page that redirects off the site", async () => {
    const out = await readWebsite("https://a.example/", {
      resolve: dns,
      request: async (url) =>
        url.toString() === "https://a.example/pricing"
          ? { status: 302, headers: { location: "https://login.other.example/" }, body: "" }
          : url.host === "login.other.example"
            ? { status: 200, headers: { "content-type": "text/html" }, body: html("Login", LONG) }
            : { status: url.pathname === "/" ? 200 : 404, headers: { "content-type": "text/html" }, body: url.pathname === "/" ? html("Home", LONG) : "" },
    });
    expect(out.docs).toHaveLength(1);
    expect(out.skipped).toContain("https://a.example/pricing");
  });

  it("fails on the home page, and on a page with no words", async () => {
    await expect(readWebsite("https://a.example/", { resolve: dns, request: site({}) })).rejects.toThrow(SourceError);
    await expect(readWebsite("https://a.example/", { resolve: dns, request: site({ "https://a.example/": "<html><body><img src=x></body></html>" }) })).rejects.toThrow(/only read a few words/);
  });

  it("treats a single-page app as one page and says what to do instead", async () => {
    const spa = '<html><head><title>Junbi</title><meta name="description" content="Convert your study notes into podcasts."></head><body><div id="root">Loading Junbi...</div></body></html>';
    const request: Requester = async () => ({ status: 200, headers: { "content-type": "text/html" }, body: spa });
    await expect(readWebsite("https://junbi.example/", { resolve: dns, request })).rejects.toThrow(/Connect the GitHub repository/);
  });

  it("does not keep copies of the same page", async () => {
    const same = html("Home", LONG);
    const request: Requester = async () => ({ status: 200, headers: { "content-type": "text/html" }, body: same });
    const out = await readWebsite("https://a.example/", { resolve: dns, request });
    expect(out.docs).toHaveLength(1);
  });

  it("never reads more than six pages", () => {
    const links = Array.from({ length: 30 }, (_, i) => new URL(`https://a.example/features/f${i}`));
    expect(choosePages(new URL("https://a.example/"), links)).toHaveLength(5);
  });
});

describe("fitSources", () => {
  const doc = (kind: SourceDoc["kind"], n: number, name: string = kind): SourceDoc => ({ kind, url: `https://x.test/${name}`, title: name, chars: n, text: "x".repeat(n) });
  it("keeps everything when it fits", () => {
    const { docs, used } = fitSources([doc("page", 100), doc("readme", 200)], 10_000);
    expect(docs.map((d) => d.kind)).toEqual(["readme", "page"]);
    expect(used.every((u) => !("text" in u))).toBe(true);
  });
  it("lets no one document crowd out the rest", () => {
    const { docs } = fitSources([doc("readme", 50_000), doc("pricing", 5000), doc("page", 5000, "a")], 12_000);
    expect(docs.map((d) => d.kind)).toEqual(["readme", "pricing", "page"]);
    expect(docs[0]!.chars).toBeLessThanOrEqual(4000);
    expect(docs.reduce((n, d) => n + d.chars, 0)).toBeLessThanOrEqual(12_000);
  });
  it("drops empty documents", () => {
    expect(fitSources([doc("page", 0), doc("readme", 10)]).docs).toHaveLength(1);
  });
});

describe("GitHub App auth", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });

  it("makes a JWT GitHub accepts: RS256, issuer, short life, back-dated", async () => {
    const jwt = createAppJwt("12345", privateKey, 1_000_000);
    const [h, p, s] = jwt.split(".") as [string, string, string];
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    expect(JSON.parse(Buffer.from(p, "base64url").toString())).toEqual({ iat: 999_940, exp: 1_000_540, iss: "12345" });
    const { createVerify } = await import("node:crypto");
    expect(createVerify("RSA-SHA256").update(`${h}.${p}`).verify(publicKey, Buffer.from(s, "base64url"))).toBe(true);
  });

  const secret = "s".repeat(32);
  const state = { workspaceId: "w", userId: "u", nonce: "n", exp: 2000 };
  it("only trusts a state we signed, unchanged, before it expires", () => {
    const token = signInstallState(state, secret);
    expect(verifyInstallState(token, secret, 1000)).toEqual(state);
    expect(verifyInstallState(token, secret, 2000)).toBeNull(); // expired
    expect(verifyInstallState(token, "t".repeat(32), 1000)).toBeNull(); // another secret
    const [body, sig] = token.split(".") as [string, string];
    const forged = Buffer.from(JSON.stringify({ ...state, userId: "someone-else" })).toString("base64url");
    expect(verifyInstallState(`${forged}.${sig}`, secret, 1000)).toBeNull();
    expect(verifyInstallState(`${body}.${sig}.extra`, secret, 1000)).toBeNull();
    expect(verifyInstallState("garbage", secret, 1000)).toBeNull();
    expect(verifyInstallState(`${body}.`, secret, 1000)).toBeNull();
  });

  it("asks GitHub for an installation token with the app JWT", async () => {
    const seen: { url: string; auth: string; method?: string }[] = [];
    const f = (async (url: string, init: RequestInit) => {
      seen.push({ url, auth: (init.headers as Record<string, string>).authorization!, method: init.method });
      return new Response(JSON.stringify({ token: "ghs_x" }), { status: 201 });
    }) as unknown as typeof fetch;
    expect(await installationToken({ appId: "1", privateKey }, 99, f)).toBe("ghs_x");
    expect(seen[0]).toMatchObject({ url: "https://api.github.com/app/installations/99/access_tokens", method: "POST" });
    expect(seen[0]!.auth).toMatch(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
  });

  it("confirms an installation belongs to the person, using their own token", async () => {
    const f = (async (url: string, init: RequestInit) => {
      if (url === "https://github.com/login/oauth/access_token") return new Response(JSON.stringify({ access_token: "ghu_me" }));
      expect((init.headers as Record<string, string>).authorization).toBe("Bearer ghu_me");
      return new Response(JSON.stringify({ installations: [{ id: 7, account: { login: "junbi", type: "Organization" } }, { id: 8, account: null }] }));
    }) as unknown as typeof fetch;
    const token = await exchangeUserCode({ clientId: "c", clientSecret: "s" }, "code", f);
    expect(await userInstallations(token, f)).toEqual([{ id: 7, login: "junbi", type: "Organization" }]);
  });

  it("explains a refused sign-in", async () => {
    const f = (async () => new Response(JSON.stringify({ error: "bad_verification_code" }))) as unknown as typeof fetch;
    await expect(exchangeUserCode({ clientId: "c", clientSecret: "s" }, "x", f)).rejects.toThrow(/did not confirm/);
  });
});

describe("chooseDocPaths", () => {
  it("takes the README, useful root files and the docs folder, not changelogs or vendored files", () => {
    const paths = ["README.md", "CHANGELOG.md", "src/a.ts", "docs/guide.md", "docs/deep/x/y.md", "docs/CONTRIBUTING.md", "pricing.md", "node_modules/p/README.md", "notes.md", ".github/x.md"];
    expect(chooseDocPaths(paths)).toEqual(["README.md", "pricing.md", "docs/guide.md", "docs/deep/x/y.md"]);
  });
  it("reads at most eight files", () => {
    expect(chooseDocPaths(Array.from({ length: 40 }, (_, i) => `docs/p${i}.md`))).toHaveLength(8);
  });
});

describe("readRepo", () => {
  const b64 = (s: string) => Buffer.from(s).toString("base64");
  const files: Record<string, string> = {
    "README.md": "# Junbi\nStudy tools for college students.",
    "docs/pricing.md": "Free for students.",
    "package.json": JSON.stringify({ name: "junbi", description: "Study tools", keywords: ["study"] }),
  };
  const repoFetch = (override: Partial<Record<string, Response>> = {}) =>
    (async (url: string) => {
      const u = new URL(url);
      if (override[u.pathname]) return override[u.pathname]!;
      if (u.pathname === "/repos/junbi/junbi") return new Response(JSON.stringify({ description: "Study app", homepage: "https://junbi.app", html_url: "https://github.com/junbi/junbi", default_branch: "main", topics: ["edtech"] }));
      if (u.pathname === "/repos/junbi/junbi/git/trees/main") return new Response(JSON.stringify({ tree: Object.keys(files).map((path) => ({ path, type: "blob" })).concat([{ path: "docs", type: "tree" }]) }));
      const m = u.pathname.match(/^\/repos\/junbi\/junbi\/contents\/(.+)$/);
      if (m && files[decodeURIComponent(m[1]!)]) {
        const path = decodeURIComponent(m[1]!);
        return new Response(JSON.stringify({ content: b64(files[path]!), encoding: "base64", size: files[path]!.length, html_url: `https://github.com/junbi/junbi/blob/main/${path}`, path }));
      }
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;

  it("reads the repo's own description, README, docs and package description", async () => {
    const docs = await readRepo("tok", { owner: "junbi", name: "junbi" }, repoFetch());
    expect(docs.map((d) => [d.kind, d.title])).toEqual([["meta", "junbi/junbi on GitHub"], ["readme", "README.md"], ["doc", "docs/pricing.md"], ["manifest", "package.json"]]);
    expect(docs[0]!.text).toContain("Homepage: https://junbi.app");
    expect(docs[1]!.url).toBe("https://github.com/junbi/junbi/blob/main/README.md");
  });

  it("never downloads key or env files, and reports them so the founder can see", async () => {
    const asked: string[] = [];
    const sensitive: Record<string, string> = {
      ...files,
      ".env": "SUPABASE_SERVICE_KEY=abc",
      "AuthKey_N2FB7Z4HRY.p8": "-----BEGIN PRIVATE KEY-----\nxyz\n-----END PRIVATE KEY-----",
      "docs/setup.md": "Use the key sk_live_51HxYzABCDEFGHIJKLMNOPQRS to test.",
    };
    const f = (async (url: string) => {
      const u = new URL(url);
      asked.push(decodeURIComponent(u.pathname));
      if (u.pathname === "/repos/junbi/junbi") return new Response(JSON.stringify({ description: null, homepage: null, html_url: "https://github.com/junbi/junbi", default_branch: "main" }));
      if (u.pathname === "/repos/junbi/junbi/git/trees/main") return new Response(JSON.stringify({ tree: Object.keys(sensitive).map((path) => ({ path, type: "blob" })) }));
      const m = u.pathname.match(/^\/repos\/junbi\/junbi\/contents\/(.+)$/);
      const path = m ? decodeURIComponent(m[1]!) : "";
      if (sensitive[path] !== undefined) return new Response(JSON.stringify({ content: b64(sensitive[path]!), encoding: "base64", size: sensitive[path]!.length, html_url: `https://x/${path}`, path }));
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;

    const report = await readRepoReport("tok", { owner: "junbi", name: "junbi" }, f);
    expect(report.skippedSensitive.sort()).toEqual([".env", "AuthKey_N2FB7Z4HRY.p8"]);
    expect(asked.some((p) => p.endsWith("/.env") || p.endsWith(".p8"))).toBe(false);
    expect(report.redactions).toBe(1);
    expect(report.docs.map((d) => d.text).join("\n")).not.toContain("sk_live_51");
  });

  it("skips a starter-template README and reads the site's index.html instead", async () => {
    const lovable: Record<string, string> = {
      "README.md": "# Welcome to your Lovable project\n\n## Project info",
      "index.html": '<html><head><title>Junbi | Turn your Quizlets &amp; Notes into Podcasts</title><meta name="description" content="Convert your study notes into podcasts."></head></html>',
    };
    const f = (async (url: string) => {
      const u = new URL(url);
      if (u.pathname === "/repos/w/c") return new Response(JSON.stringify({ description: null, homepage: null, html_url: "https://github.com/w/c", default_branch: "main" }));
      if (u.pathname === "/repos/w/c/git/trees/main") return new Response(JSON.stringify({ tree: Object.keys(lovable).map((path) => ({ path, type: "blob" })) }));
      const m = u.pathname.match(/^\/repos\/w\/c\/contents\/(.+)$/);
      const path = m ? decodeURIComponent(m[1]!) : "";
      if (lovable[path] !== undefined) return new Response(JSON.stringify({ content: b64(lovable[path]!), encoding: "base64", size: lovable[path]!.length, html_url: `https://x/${path}`, path }));
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;

    const report = await readRepoReport("tok", { owner: "w", name: "c" }, f);
    expect(report.skippedTemplateReadme).toBe(true);
    expect(report.docs.map((d) => d.kind)).toEqual(["page"]);
    const page = report.docs.find((d) => d.kind === "page")!;
    expect(page.text).toBe("Title: Junbi | Turn your Quizlets & Notes into Podcasts\nDescription: Convert your study notes into podcasts.");
  });

  it("says plainly when the app cannot see the repo", async () => {
    const f = (async () => new Response("{}", { status: 404 })) as unknown as typeof fetch;
    await expect(readRepo("tok", { owner: "a", name: "b" }, f)).rejects.toThrow(/cannot see it/);
  });

  it("asks for more when there is nothing to read", async () => {
    const empty = (async (url: string) => {
      const p = new URL(url).pathname;
      if (p === "/repos/a/b") return new Response(JSON.stringify({ description: "x", homepage: null, html_url: "https://github.com/a/b", default_branch: "main" }));
      return new Response(JSON.stringify({ tree: [{ path: "src/a.ts", type: "blob" }] }));
    }) as unknown as typeof fetch;
    await expect(readRepo("tok", { owner: "a", name: "b" }, empty)).rejects.toThrow(/no README/);
  });
});
