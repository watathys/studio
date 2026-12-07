import { describe, expect, it } from "vitest";
import { planSlots } from "../calendar/plan-slots";
import { addDays, localDate, monthStart, weekday, zonedInstant } from "../calendar/time";

describe("time", () => {
  it("turns a wall clock in a zone into the right instant, either side of a clock change", () => {
    expect(zonedInstant("2026-12-07", "18:00", "UTC").toISOString()).toBe("2026-12-07T18:00:00.000Z");
    expect(zonedInstant("2026-12-07", "18:00", "Europe/Berlin").toISOString()).toBe("2026-12-07T17:00:00.000Z"); // CET, +1
    expect(zonedInstant("2026-07-07", "18:00", "Europe/Berlin").toISOString()).toBe("2026-07-07T16:00:00.000Z"); // CEST, +2
    expect(zonedInstant("2026-12-07", "18:00", "America/Denver").toISOString()).toBe("2026-12-08T01:00:00.000Z"); // MST, -7
    expect(zonedInstant("2026-03-07", "18:00", "America/Denver").toISOString()).toBe("2026-03-08T01:00:00.000Z"); // day before DST
    expect(zonedInstant("2026-03-09", "18:00", "America/Denver").toISOString()).toBe("2026-03-10T00:00:00.000Z"); // MDT, -6
    expect(zonedInstant("2026-12-07", "09:00", "Asia/Kolkata").toISOString()).toBe("2026-12-07T03:30:00.000Z"); // half-hour zone
  });
  it("moves a time that does not exist forward", () => {
    // 2026-03-08 02:30 does not happen in Denver (02:00 -> 03:00).
    expect(zonedInstant("2026-03-08", "02:30", "America/Denver").toISOString()).toBe("2026-03-08T09:30:00.000Z");
  });
  it("knows the local date and weekday", () => {
    expect(localDate(new Date("2026-12-07T03:00:00Z"), "America/Denver")).toBe("2026-12-06");
    expect(localDate(new Date("2026-12-07T03:00:00Z"), "Asia/Tokyo")).toBe("2026-12-07");
    expect(weekday("2026-12-07")).toBe(0); // Monday
    expect(weekday("2026-12-13")).toBe(6);
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(monthStart("2026-12-15")).toBe("2026-12-01");
    expect(monthStart("2026-01-15", 1)).toBe("2025-12-01");
  });
});

const plan = (over: Partial<Parameters<typeof planSlots>[0]> = {}) =>
  planSlots({ startDate: "2026-12-07", postsPerWeek: 3, postTime: "18:00", timezone: "UTC", ...over });

describe("planSlots", () => {
  it("covers 30 days at the chosen cadence, on spread-out weekdays", () => {
    const slots = plan();
    expect(slots.map((s) => weekday(s.date))).toEqual(slots.map((s) => [0, 2, 4][slots.indexOf(s) % 3]));
    expect(slots.at(-1)!.date <= "2027-01-05").toBe(true);
    expect(slots).toHaveLength(13); // 4 weeks x 3 + Mon Jan 4 (day 28) and Wed Jan 6 is day 30, out
  });

  it.each([1, 2, 3, 4, 5, 6, 7])("posts %i a week", (n) => {
    const slots = plan({ postsPerWeek: n, days: 28 });
    expect(slots).toHaveLength(n * 4);
  });

  it("never plans the same kind twice in a row, and mixes about 30/30/20/20", () => {
    const slots = plan({ postsPerWeek: 7 });
    for (let i = 1; i < slots.length; i++) expect(slots[i]!.kind).not.toBe(slots[i - 1]!.kind);
    const share = (k: string) => slots.filter((s) => s.kind === k).length / slots.length;
    expect(share("history_story")).toBeGreaterThan(0.2);
    expect(share("history_story")).toBeLessThan(0.4);
    expect(share("howto")).toBeGreaterThan(0.2);
    expect(share("explainer")).toBeGreaterThan(0.1);
    expect(share("explainer")).toBeLessThan(0.3);
    expect(share("build_in_public")).toBeGreaterThan(0.1);
    expect(share("build_in_public")).toBeLessThan(0.3);
  });

  it("gives every pillar a turn, and each kind every pillar", () => {
    const slots = plan({ postsPerWeek: 7 });
    expect(new Set(slots.map((s) => s.pillar))).toEqual(new Set([0, 1, 2]));
    for (const kind of ["history_story", "howto"]) {
      expect(new Set(slots.filter((s) => s.kind === kind).map((s) => s.pillar)).size).toBe(3);
    }
  });

  it("is the same every time", () => {
    expect(plan()).toEqual(plan());
  });

  it("posts at the local time, in the brand's time zone", () => {
    const [first] = plan({ timezone: "America/Denver", postTime: "18:30" });
    expect(first!.scheduled_for.toISOString()).toBe("2026-12-08T01:30:00.000Z");
    expect(first!.date).toBe("2026-12-07");
  });

  it("skips days that are taken and continues slot numbers", () => {
    const slots = plan({ firstSlot: 10, skipDates: new Set(["2026-12-07"]) });
    expect(slots[0]!.date).toBe("2026-12-09");
    expect(slots[0]!.slot).toBe(10);
    expect(slots.map((s) => s.slot)).toEqual(slots.map((_, i) => 10 + i));
  });

  it("balances against what is already planned and does not repeat the kind before it", () => {
    const slots = plan({ existing: [{ kind: "howto", date: "2026-12-04" }, { kind: "history_story", date: "2026-12-06" }] });
    expect(slots[0]!.kind).not.toBe("history_story");
  });

  it("refuses a cadence we do not offer", () => {
    expect(() => plan({ postsPerWeek: 0 })).toThrow(RangeError);
    expect(() => plan({ postsPerWeek: 8 })).toThrow(RangeError);
  });
});
