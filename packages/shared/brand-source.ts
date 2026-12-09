// Turns whatever a founder pastes into "where we read about the product": a GitHub repository or a public website.
// Used on the landing page (client) and the new-brand page (server), so it stays free of server-only code.

export type BrandSource = { kind: "github"; repo: string } | { kind: "website"; url: string };

const NAME = "[A-Za-z0-9_.-]{1,100}";
const GITHUB_SSH = new RegExp(`^git@github\\.com:(${NAME})/(${NAME}?)(?:\\.git)?$`, "i");
const GITHUB_HOSTS = new Set(["github.com", "www.github.com"]);
const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/i;

const stripGit = (name: string) => name.replace(/\.git$/i, "");

/** Null when the text is neither a GitHub repository nor a public http(s) website. */
export function parseBrandSource(input: string): BrandSource | null {
  const text = input.trim();
  if (!text) return null;

  const ssh = GITHUB_SSH.exec(text);
  if (ssh?.[1] && ssh[2]) return { kind: "github", repo: `${ssh[1]}/${stripGit(ssh[2])}` };

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(text);
  let url: URL;
  try {
    url = new URL(hasScheme ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();

  if (GITHUB_HOSTS.has(host)) {
    const [owner, repo] = url.pathname.split("/").filter(Boolean);
    if (!owner || !repo || !new RegExp(`^${NAME}$`).test(owner) || !new RegExp(`^${NAME}$`).test(repo)) return null;
    return { kind: "github", repo: `${owner}/${stripGit(repo)}` };
  }

  if (!host.includes(".") || PRIVATE_HOST.test(host) || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return null;
  return { kind: "website", url: url.toString() };
}

const titleCase = (s: string) =>
  s
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

/** A first guess at the brand's name, for the founder to correct. */
export function nameFromSource(source: BrandSource): string {
  if (source.kind === "github") return titleCase(source.repo.split("/")[1] ?? source.repo).slice(0, 80);
  const host = new URL(source.url).hostname.replace(/^www\./, "");
  return titleCase(host.split(".")[0] ?? host).slice(0, 80);
}
