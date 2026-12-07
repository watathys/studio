/** `2026-12-07` in the given time zone, for an instant. */
export function localDate(instant: Date, timeZone: string): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(instant);
  return p; // en-CA gives YYYY-MM-DD
}

/** Minutes the zone is ahead of UTC at an instant. */
function offsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60000);
}

/** The instant when a wall clock in `timeZone` reads `date` `HH:MM`. A time that does not exist (clocks jump forward) becomes the next valid one. */
export function zonedInstant(date: string, hhmm: string, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const [hh, mm] = hhmm.split(":").map(Number) as [number, number];
  const naive = Date.UTC(y, m - 1, d, hh, mm);
  // Take the offset at the guess, then again at the corrected instant (they differ only around a clock change).
  let t = naive - offsetMinutes(new Date(naive), timeZone) * 60000;
  t = naive - offsetMinutes(new Date(t), timeZone) * 60000;
  // If the zone's clock does not read that time at that instant, the time falls in the hour the clocks skip.
  // Use the offset from before the change, which lands the post just after the gap.
  if (offsetMinutes(new Date(t), timeZone) * 60000 !== naive - t) {
    t = naive - offsetMinutes(new Date(t - 6 * 3600_000), timeZone) * 60000;
  }
  return new Date(t);
}

/** `2026-12-07` plus n days. Works on the calendar date, so clock changes do not matter. */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** 0 = Monday ... 6 = Sunday. */
export function weekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** First day of the month in `YYYY-MM-01` form, `back` months before the month `date` is in. */
export function monthStart(date: string, back = 0): string {
  const [y, m] = date.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 10);
}
