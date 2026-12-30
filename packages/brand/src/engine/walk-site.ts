import type { SeenAs, SiteTour, Visit } from "@lore/ai";
import type { LoginStatus } from "@lore/shared";
import { parsePublicUrl } from "../net/public-fetch";
import type { WalkedSite } from "./brief";

export type WalkInput = {
  name: string;
  /** The live site as the client or their repository gave it. */
  siteUrl: string | null;
  login: { id: string; url: string } | null;
};

export interface WalkDeps {
  /** Waits until we know whether the demo login works. */
  loginStatus(loginId: string): Promise<LoginStatus>;
  log?(message: string, data?: Record<string, unknown>): void;
  tour(input: { name: string; visits: readonly Visit[] }): Promise<SiteTour>;
}

/** Where code, apps and posts live is not the product's own site. */
const NOT_THEIR_SITE =
  /(^|\.)(github\.com|gitlab\.com|npmjs\.com|bitbucket\.org|apps\.apple\.com|play\.google\.com|x\.com|twitter\.com|facebook\.com|instagram\.com|linkedin\.com|youtube\.com|tiktok\.com|medium\.com|discord\.(com|gg)|linktr\.ee)$/i;

/** The address to start on, or null when it is not one we can walk through. Repositories often leave out the https. */
export function siteToWalk(raw: string | null): string | null {
  if (!raw?.trim()) return null;
  try {
    const url = parsePublicUrl(/^[a-z][a-z0-9+.-]*:/i.test(raw.trim()) ? raw : `https://${raw.trim()}`);
    return NOT_THEIR_SITE.test(url.hostname) ? null : url.href;
  } catch {
    return null;
  }
}

const NO_SIGN_IN: Record<Exclude<LoginStatus, "validated">, string> = {
  failed: "We could not sign in with your demo login, so this brief only knows your public pages. Check the login, then have the brief written again.",
  needs_person: "Your site asked for a code when we signed in, so this brief only knows your public pages. Use a demo account without that step.",
  pending: "Checking your demo login took too long, so this brief only knows your public pages. You can have it written again in a few minutes.",
};
const NOT_CHECKED = "We could not check your demo login just now, so this brief only knows your public pages. You can have it written again later.";
const NOTHING_READ = "Our browser could not walk through your live site this time.";
const SHUT_OUT = "We did not get past your sign-in with the demo login, so this brief only knows your public pages. Save the login again under Settings, then have the brief written again.";
const NOT_READ: Record<SeenAs, string> = {
  app: "Our browser could not walk through the pages behind your sign-in this time, so this brief only knows your public pages.",
  public: "Our browser could not walk through your public pages this time.",
};

/** Walks through the pages behind the demo login first, then the public ones. Null when there is nowhere to go. */
export async function walkClientSite({ name, siteUrl, login }: WalkInput, deps: WalkDeps): Promise<WalkedSite> {
  const status = login && (await deps.loginStatus(login.id).catch((e: unknown) => {
    deps.log?.("the demo login could not be checked", { error: e instanceof Error ? e.message : String(e) });
    return "unknown" as const;
  }));
  const start = siteToWalk(siteUrl);
  const visits: Visit[] = [
    ...(login && status === "validated" ? [{ startUrl: login.url, loginId: login.id }] : []),
    ...(start ? [{ startUrl: start, loginId: null }] : []),
  ];
  const noSignIn = !status || status === "validated" ? null : status === "unknown" ? NOT_CHECKED : NO_SIGN_IN[status];
  if (!visits.length) return noSignIn ? { notes: [], failed: [], problem: noSignIn } : null;

  const tour = await deps.tour({ name, visits });
  const notRead = (["app", "public"] as const).find((seenAs) => tour.failed.includes(seenAs));
  if (tour.isShutOut) return { ...tour, problem: SHUT_OUT };
  if (!tour.notes.length && tour.failed.length) return { ...tour, problem: noSignIn ?? NOTHING_READ };
  return { ...tour, problem: noSignIn ?? (notRead ? NOT_READ[notRead] : null) };
}
