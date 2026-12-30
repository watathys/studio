// The days of a month as plain `YYYY-MM-DD` dates, and which of them an instant falls on. Pure.

const DAY_MS = 86_400_000;
const noon = (date: string): Date => new Date(`${date}T12:00:00Z`);
const keyOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** The whole weeks, Monday first, that show a month (`2026-12`): its days and the few around them. */
export function monthDays(month: string): string[] {
  const first = noon(`${month}-01`);
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0, 12));
  const fromMonday = (d: Date) => (d.getUTCDay() + 6) % 7;
  const start = first.getTime() - fromMonday(first) * DAY_MS;
  const end = last.getTime() + (6 - fromMonday(last)) * DAY_MS;
  return Array.from({ length: Math.round((end - start) / DAY_MS) + 1 }, (_, i) => keyOf(start + i * DAY_MS));
}

/** The month `by` months later (or earlier). */
export function shiftMonth(month: string, by: number): string {
  const d = noon(`${month}-01`);
  return keyOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by, 1, 12)).slice(0, 7);
}

/** The day and the time of an instant, as a clock in that time zone shows them. */
export function dayAndTime(iso: string, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}
