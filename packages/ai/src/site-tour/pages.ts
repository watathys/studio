import { redactPersonal } from "./redact";
import { NEVER_PRESS, skipOn } from "./reader";
import { z } from "zod";

const LinkSchema = z.object({ path: z.string(), name: z.string() });
const TourPageSchema = z.object({
  path: z.string().startsWith("/"),
  title: z.string(),
  headings: z.array(z.string()),
  buttons: z.array(z.string()),
  links: z.array(LinkSchema),
  text: z.string(),
});
export type TourPage = z.infer<typeof TourPageSchema>;
export type TourLink = z.infer<typeof LinkSchema>;
/** `origin`: where the site really is, after it sent us on from the address we had. */
export type SitePages = { origin: string; pages: TourPage[]; /** Pages that would not open. */ failed: string[] };

const ReadSchema = z.object({ origin: z.url(), pages: z.array(TourPageSchema).min(1), failed: z.array(z.string().nullable()) });

/** What the reader sent back, with personal details taken out before anything else sees it. */
export function readPagesFrom(output: string): SitePages {
  const { origin, pages, failed } = ReadSchema.parse(JSON.parse(output));
  return { origin, pages: pages.map(withoutPersonal), failed: failed.filter((path) => path !== null) };
}

const withoutPersonal = (p: TourPage): TourPage => ({
  ...p,
  title: redactPersonal(p.title),
  headings: p.headings.map(redactPersonal),
  buttons: p.buttons.map(redactPersonal),
  links: p.links.map((l) => ({ ...l, name: redactPersonal(l.name) })),
  text: redactPersonal(p.text),
});

/** Pages with the same address apart from the last part: more than this many are items in a list, not pages. */
const LIST_SIZE = 6;
/** How many of a list are enough to know what one looks like. */
const FROM_A_LIST = 2;
const FILE = /\.[a-z0-9]{2,5}$/i;
/** A number, or a long code: the address of one thing somebody made. */
const ITEM_ID = /^(\d+|(?=.*\d)[a-z0-9_-]{16,})$/i;

/** An entry in the product's menu: `/#Weekly review`. */
export const isMenuEntry = (path: string): boolean => path.includes("#");
const neverPress = new RegExp(NEVER_PRESS, "i");
const tidy = (path: string) => path.replace(/\/+$/, "") || "/";
/**
 * The address of a signed-in page as it may be kept: only the part of the product it is in. What comes after can be
 * somebody's name or the title of something they made.
 */
export function keptPath(address: string): string {
  // The name of a menu entry says nothing an address should: what the page is for is in its note.
  const [path = "/"] = address.split("#");
  const [first, ...rest] = tidy(path).split("/").filter(Boolean);
  if (first === undefined) return "/";
  const area = ITEM_ID.test(first) || /@|%40/i.test(first) ? "*" : first;
  return rest.length ? `/${area}/*` : `/${area}`;
}

/** Most of what is on the page is there for everybody: only the menu may differ once somebody signs in. */
const MOSTLY = 0.7;
const linesOf = (p: TourPage) => p.text.split("\n").map((l) => l.trim()).filter((l) => l.length > 2);
export function isSamePage(signedIn: TourPage, signedOut: TourPage): boolean {
  if (tidy(signedIn.path) !== tidy(signedOut.path)) return false;
  const [mine, open] = [linesOf(signedIn), new Set(linesOf(signedOut))];
  return mine.length > 0 && mine.filter((l) => open.has(l)).length / mine.length >= MOSTLY;
}

/** `/podcast/81c2…` and `/podcast/77aa…` are the same kind of page. */
const shapeOf = (path: string) => tidy(path).split("/").map((part) => (ITEM_ID.test(part) ? "*" : part)).join("/");
const parentOf = (path: string) => tidy(path).split("/").slice(0, -1).join("/");

/** The links worth offering: on this site, safe to open, not tried yet, and only a couple out of each long list. */
export function openLinks({ pages, failed }: Pick<SitePages, "pages" | "failed">, isSignedIn: boolean): TourLink[] {
  const skip = new RegExp(skipOn(isSignedIn), "i");
  const tried = new Set([...pages.map((p) => p.path), ...failed].map(tidy));
  const byPath = new Map<string, TourLink>();
  for (const { path, name } of pages.flatMap((p) => p.links)) {
    const key = tidy(path);
    if (isMenuEntry(key) && (!isSignedIn || neverPress.test(key.slice(key.indexOf("#") + 1)))) continue;
    if (tried.has(key) || byPath.has(key) || !key.startsWith("/") || skip.test(key) || FILE.test(key) || /@|%40/i.test(key)) continue;
    byPath.set(key, { path: key, name });
  }
  const links = [...byPath.values()];
  const siblings = (parent: string) => links.filter((l) => parentOf(l.path) === parent).length;
  const taken = new Map<string, number>();
  return links.filter((l) => {
    const shape = shapeOf(l.path);
    const parent = parentOf(l.path);
    const isLongList = parent !== "" && siblings(parent) > LIST_SIZE;
    const group = shape.includes("*") ? shape : isLongList ? `${parent}/*` : null;
    if (group === null) return true;
    const n = (taken.get(group) ?? 0) + 1;
    taken.set(group, n);
    return n <= FROM_A_LIST;
  });
}
