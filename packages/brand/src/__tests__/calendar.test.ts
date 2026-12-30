import { PurposeSchema } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { kindsFor } from "../calendar/kinds";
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

describe("kindsFor", () => {
  it("lets the founder speak only when they told us something to say", () => {
    for (const purpose of [undefined, ...PurposeSchema.options]) expect(kindsFor(purpose, false)).not.toContain("build_in_public");
    expect(kindsFor("launch", true)).toEqual(["explainer", "build_in_public"]);
  });

  it("gives only the kinds that do the job, so a video for views never needs the website", () => {
    expect(kindsFor(undefined, false)).toEqual(["history_story", "howto", "explainer"]);
    expect(kindsFor("views", false)).toEqual(["history_story", "howto"]);
    expect(kindsFor("how_it_works", false)).toEqual(["explainer"]);
  });
});
