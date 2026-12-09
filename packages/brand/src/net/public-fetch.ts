import { lookup as dnsLookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import { isPublicIp } from "./ip";

/** Something we show a founder as is: it never carries a secret or an internal address. */
export class SourceError extends Error {
  override name = "SourceError";
}

export type Address = { address: string; family: 4 | 6 };
export type Resolver = (hostname: string) => Promise<Address[]>;

export type RawResponse = { status: number; headers: Record<string, string | undefined>; body: string };
/** Does one request, to the address `resolve` gives, without following redirects. */
export type Requester = (url: URL, resolve: Resolver, limits: Limits) => Promise<RawResponse>;

export type Limits = { maxBytes: number; timeoutMs: number };

export type FetchedPage = { url: string; contentType: string; body: string };

export type PublicFetchOptions = {
  resolve?: Resolver;
  request?: Requester;
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  /** Content types to accept. Default: text, HTML, XML and JSON. */
  contentTypes?: RegExp;
};

const DEFAULTS = { maxBytes: 1_500_000, timeoutMs: 8000, maxRedirects: 4 };
const TEXT_TYPES = /^(text\/|application\/(xhtml\+xml|xml|json))/i;
const USER_AGENT = "LoreStudioBot/1.0 (+reads a page its owner asked us to read)";

export const defaultResolver: Resolver = (hostname) =>
  new Promise((resolve, reject) => {
    dnsLookup(hostname, { all: true, verbatim: true }, (err, addresses) =>
      err ? reject(err) : resolve(addresses.map((a) => ({ address: a.address, family: a.family === 6 ? 6 : 4 }))),
    );
  });

/** Resolves a name and refuses it unless EVERY address is public. Returns the addresses to connect to. */
export async function resolvePublic(hostname: string, resolve: Resolver): Promise<Address[]> {
  const bare = hostname.replace(/^\[|\]$/g, "");
  if (isIP(bare)) {
    if (!isPublicIp(bare)) throw new SourceError("That address is not on the public internet.");
    return [{ address: bare, family: isIP(bare) === 6 ? 6 : 4 }];
  }
  let addresses: Address[];
  try {
    addresses = await resolve(bare);
  } catch {
    throw new SourceError(`We could not find ${bare}.`);
  }
  if (addresses.length === 0) throw new SourceError(`We could not find ${bare}.`);
  if (!addresses.every((a) => isPublicIp(a.address))) throw new SourceError("That address is not on the public internet.");
  return addresses;
}

/** Checks the parts of a URL we accept before any network happens. */
export function parsePublicUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new SourceError("That is not a web address. Use one like https://example.com.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new SourceError("Only http and https addresses work.");
  if (url.username || url.password) throw new SourceError("Addresses with a password in them are not allowed.");
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  if (port !== "80" && port !== "443") throw new SourceError("Only the standard web ports (80 and 443) work.");
  return url;
}

/**
 * The default requester. The connection goes to an address that was checked in the same lookup used to connect, so a
 * name that changes its answer between the check and the connection (DNS rebinding) cannot reach a private address.
 */
export const nodeRequester: Requester = (url, resolve, limits) =>
  new Promise<RawResponse>((done, fail) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method: "GET",
        headers: { "user-agent": USER_AGENT, accept: "text/html,text/plain,text/markdown;q=0.9,*/*;q=0.1", "accept-encoding": "identity" },
        timeout: limits.timeoutMs,
        lookup: (hostname, options, callback) => {
          resolvePublic(hostname, resolve).then(
            (addrs) => {
              if (options.all) callback(null, addrs as never, undefined as never);
              else callback(null, addrs[0]!.address, addrs[0]!.family);
            },
            (e: Error) => callback(e, "", 4),
          );
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > limits.maxBytes) {
            res.destroy();
            fail(new SourceError("That page is too big to read."));
            return;
          }
          chunks.push(c);
        });
        res.on("end", () =>
          done({
            status: res.statusCode ?? 0,
            headers: Object.fromEntries(Object.entries(res.headers).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])),
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
        res.on("error", fail);
      },
    );
    req.on("timeout", () => {
      req.destroy();
      fail(new SourceError("That page took too long to answer."));
    });
    req.on("error", (e) => fail(e instanceof SourceError ? e : new SourceError("We could not connect to that page.")));
    req.end();
  });

/** Reads one public web page as text. Follows a few redirects, and checks every hop. Never touches a private address. */
export async function fetchPublicPage(raw: string, options: PublicFetchOptions = {}): Promise<FetchedPage> {
  const resolve = options.resolve ?? defaultResolver;
  const request = options.request ?? nodeRequester;
  const limits: Limits = { maxBytes: options.maxBytes ?? DEFAULTS.maxBytes, timeoutMs: options.timeoutMs ?? DEFAULTS.timeoutMs };
  const maxRedirects = options.maxRedirects ?? DEFAULTS.maxRedirects;

  let url = parsePublicUrl(raw);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    await resolvePublic(url.hostname, resolve); // refuse early, with a clear message
    const res = await request(url, resolve, limits);
    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      try {
        url = parsePublicUrl(new URL(res.headers.location, url).toString());
      } catch (e) {
        throw e instanceof SourceError ? e : new SourceError("That page redirects somewhere we cannot read.");
      }
      continue;
    }
    if (res.status < 200 || res.status >= 300) throw new SourceError(`That page answered with an error (${res.status}).`);
    const contentType = res.headers["content-type"] ?? "text/plain";
    if (!(options.contentTypes ?? TEXT_TYPES).test(contentType)) throw new SourceError("That address is not a web page.");
    return { url: url.toString(), contentType, body: res.body };
  }
  throw new SourceError("That page redirects too many times.");
}
