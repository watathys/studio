import type { SourceDoc } from "@lore/shared";
import { SourceError } from "../net/public-fetch";
import { metaDescription, pageTitle } from "../text/html";
import { createAppJwt } from "./github-auth";
import { isSensitivePath, isTemplateReadme, redactSecrets } from "./secrets";

const API = "https://api.github.com";
const MAX_DOC_FILES = 8;
const MAX_FILE_BYTES = 120_000;
const MAX_DOC_CHARS = 12_000;

export type GithubFetch = typeof fetch;

export type GithubApp = { appId: string; privateKey: string };

export type RepoRef = { owner: string; name: string };

export const parseRepo = (full: string): RepoRef => {
  const [owner, name, extra] = full.split("/");
  if (!owner || !name || extra !== undefined) throw new SourceError("Use the repository as owner/name.");
  return { owner, name };
};

async function call<T>(f: GithubFetch, url: string, headers: Record<string, string>, init?: RequestInit): Promise<T> {
  const res = await f(url, {
    ...init,
    headers: { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "lore-studio", ...headers },
  });
  if (res.status === 404) throw new SourceError("GitHub says that repository or file is not there, or the app cannot see it.");
  if (res.status === 401 || res.status === 403) throw new SourceError("GitHub did not let us in. Install the app on that repository again.");
  if (!res.ok) throw new SourceError(`GitHub answered with an error (${res.status}).`);
  return (await res.json()) as T;
}

/** A token for one installation. It reads what the founder let the app see, and expires in an hour. Never stored. */
export async function installationToken(app: GithubApp, installationId: number, f: GithubFetch = fetch): Promise<string> {
  const jwt = createAppJwt(app.appId, app.privateKey);
  const out = await call<{ token: string }>(f, `${API}/app/installations/${installationId}/access_tokens`, { authorization: `Bearer ${jwt}` }, { method: "POST" });
  return out.token;
}

export type RepoSummary = { fullName: string; description: string | null; isPrivate: boolean; url: string };

/** The repositories an installation can read, for the picker. */
export async function listInstallationRepos(token: string, f: GithubFetch = fetch): Promise<RepoSummary[]> {
  const out = await call<{ repositories: { full_name: string; description: string | null; private: boolean; html_url: string }[] }>(
    f,
    `${API}/installation/repositories?per_page=100`,
    { authorization: `Bearer ${token}` },
  );
  return out.repositories.map((r) => ({ fullName: r.full_name, description: r.description, isPrivate: r.private, url: r.html_url }));
}

type Content = { content?: string; encoding?: string; size: number; html_url: string; path: string };

async function readFile(token: string, repo: RepoRef, path: string, ref: string, f: GithubFetch): Promise<{ text: string; url: string } | null> {
  try {
    const c = await call<Content>(f, `${API}/repos/${repo.owner}/${repo.name}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(ref)}`, {
      authorization: `Bearer ${token}`,
    });
    if (c.encoding !== "base64" || !c.content || c.size > MAX_FILE_BYTES) return null;
    return { text: Buffer.from(c.content, "base64").toString("utf8"), url: c.html_url };
  } catch (e) {
    if (e instanceof SourceError) return null;
    throw e;
  }
}

/** Which markdown files in a repo are worth reading: the README, then the docs folder, shortest path first. */
export function chooseDocPaths(paths: readonly string[]): string[] {
  const md = paths.filter((p) => /\.(md|mdx)$/i.test(p) && !isSensitivePath(p) && !/(^|\/)(node_modules|vendor|\.github)\//i.test(p));
  const readme = md.filter((p) => /^readme\.(md|mdx)$/i.test(p));
  const docs = md
    .filter((p) => /^docs?\//i.test(p) && !/changelog|license|code[-_]of[-_]conduct|contributing/i.test(p))
    .sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));
  const root = md.filter((p) => !p.includes("/") && !readme.includes(p) && /^(about|features|pricing|faq|overview|guide|story)/i.test(p));
  return [...readme, ...root, ...docs].slice(0, MAX_DOC_FILES);
}

/** The web app's own front page, where single-page apps keep their real title and description. */
const SITE_INDEX = ["index.html", "public/index.html", "web/index.html", "src/index.html"];

export type RepoReport = {
  docs: SourceDoc[];
  /** Files we saw in the tree and did not open because their names say they hold secrets (shown to the founder). */
  skippedSensitive: string[];
  /** How many key-shaped strings were removed from the text we did read. */
  redactions: number;
  /** A README that was only a starter template, so it was left out. */
  skippedTemplateReadme: boolean;
  /** The live site, when the repository names one. */
  homepage: string | null;
};

/**
 * Reads a repository through the GitHub App: what the repo says about itself (description, homepage), the README, the
 * top-level and docs markdown, the site's front page and the package description. Read-only: contents and metadata.
 */
export async function readRepo(token: string, repo: RepoRef, f: GithubFetch = fetch): Promise<SourceDoc[]> {
  return (await readRepoReport(token, repo, f)).docs;
}

/** readRepo, plus what was kept out and why, so the founder can see we never touched their secrets. */
export async function readRepoReport(token: string, repo: RepoRef, f: GithubFetch = fetch): Promise<RepoReport> {
  const auth = { authorization: `Bearer ${token}` };
  const meta = await call<{ description: string | null; homepage: string | null; html_url: string; default_branch: string; topics?: string[] }>(
    f,
    `${API}/repos/${repo.owner}/${repo.name}`,
    auth,
  );
  const docs: SourceDoc[] = [];
  let redactions = 0;
  let skippedTemplateReadme = false;
  const push = (kind: SourceDoc["kind"], url: string, title: string, text: string) => {
    const clean = redactSecrets(text);
    redactions += clean.count;
    const t = clean.text.trim().slice(0, MAX_DOC_CHARS);
    if (t) docs.push({ kind, url, title, chars: t.length, text: t });
  };

  push(
    "meta",
    meta.html_url,
    `${repo.owner}/${repo.name} on GitHub`,
    [meta.description && `Description: ${meta.description}`, meta.homepage && `Homepage: ${meta.homepage}`, meta.topics?.length && `Topics: ${meta.topics.join(", ")}`]
      .filter(Boolean)
      .join("\n"),
  );

  const tree = await call<{ tree: { path: string; type: string; size?: number }[] }>(
    f,
    `${API}/repos/${repo.owner}/${repo.name}/git/trees/${encodeURIComponent(meta.default_branch)}?recursive=1`,
    auth,
  );
  const all = tree.tree.filter((t) => t.type === "blob").map((t) => t.path);
  const skippedSensitive = all.filter(isSensitivePath);
  const files = all.filter((p) => !isSensitivePath(p));

  for (const path of chooseDocPaths(files)) {
    const file = await readFile(token, repo, path, meta.default_branch, f);
    if (!file) continue;
    const isReadme = /^readme/i.test(path);
    if (isReadme && isTemplateReadme(file.text)) {
      skippedTemplateReadme = true;
      continue;
    }
    push(isReadme ? "readme" : "doc", file.url, path, file.text);
  }

  const index = SITE_INDEX.find((p) => files.includes(p));
  if (index) {
    const file = await readFile(token, repo, index, meta.default_branch, f);
    if (file) {
      const title = pageTitle(file.text);
      const description = metaDescription(file.text);
      push("page", file.url, index, [title && `Title: ${title}`, description && `Description: ${description}`].filter(Boolean).join("\n"));
    }
  }

  if (files.includes("package.json")) {
    const file = await readFile(token, repo, "package.json", meta.default_branch, f);
    if (file) {
      try {
        const pkg = JSON.parse(file.text) as { name?: string; description?: string; homepage?: string; keywords?: string[] };
        push(
          "manifest",
          file.url,
          "package.json",
          [pkg.name && `Package: ${pkg.name}`, pkg.description && `Description: ${pkg.description}`, pkg.homepage && `Homepage: ${pkg.homepage}`, pkg.keywords?.length && `Keywords: ${pkg.keywords.join(", ")}`]
            .filter(Boolean)
            .join("\n"),
        );
      } catch {
        // a package.json that does not parse says nothing useful
      }
    }
  }

  if (docs.length === 0 || docs.every((d) => d.kind === "meta")) {
    throw new SourceError("That repository has no README or docs we can read.");
  }
  return { docs, skippedSensitive, redactions, skippedTemplateReadme, homepage: meta.homepage || null };
}

// ---- Sign-in step: proves the person connecting an installation really has access to it ----

/** Exchanges the `code` GitHub sent back for the person's token. The token is used once and never stored. */
export async function exchangeUserCode(
  creds: { clientId: string; clientSecret: string },
  code: string,
  f: GithubFetch = fetch,
): Promise<string> {
  const res = await f("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json", "user-agent": "lore-studio" },
    body: JSON.stringify({ client_id: creds.clientId, client_secret: creds.clientSecret, code }),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string };
  if (!res.ok || !body.access_token) throw new SourceError("GitHub did not confirm your sign-in. Try connecting again.");
  return body.access_token;
}

export type InstallationInfo = { id: number; login: string; type: "User" | "Organization" };

/** The installations this person can use. An installation id from a link is only trusted if it is in this list. */
export async function userInstallations(userToken: string, f: GithubFetch = fetch): Promise<InstallationInfo[]> {
  const out = await call<{ installations: { id: number; account: { login: string; type: string } | null }[] }>(
    f,
    `${API}/user/installations?per_page=100`,
    { authorization: `Bearer ${userToken}` },
  );
  return out.installations
    .filter((i): i is { id: number; account: { login: string; type: string } } => i.account !== null)
    .map((i) => ({ id: i.id, login: i.account.login, type: i.account.type === "Organization" ? "Organization" : "User" }));
}
