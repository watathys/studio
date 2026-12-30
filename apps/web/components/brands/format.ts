/** A date and time in the brand's own time zone, like "Mon 7 Dec, 18:30". */
export function when(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone, hourCycle: "h23" }).format(new Date(iso));
}

export function day(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone }).format(new Date(iso));
}

/** `2026-11-01` as "November 2026". */
export function monthLabel(period: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${period}T00:00:00Z`));
}

export const number = (n: number): string => new Intl.NumberFormat("en-GB").format(n);

/** Where a business is read from, for display: `owner/repo`, or the site without `https://www.` and a trailing slash. */
export function sourceLabel(brand: { source_kind: string; github_repo: string | null; source_url: string }): string {
  if (brand.source_kind === "github") return brand.github_repo ?? "GitHub";
  return brand.source_url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

/** `1 video`, `3 videos`. */
export const countOf = (n: number, one: string, many = `${one}s`): string => `${number(n)} ${n === 1 ? one : many}`;
