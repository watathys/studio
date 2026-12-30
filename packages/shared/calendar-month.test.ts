import { describe, expect, it } from "vitest";
import { dayAndTime, monthDays, shiftMonth } from "./calendar-month";

describe("monthDays", () => {
  it("shows whole weeks from Monday to Sunday", () => {
    const days = monthDays("2026-12");
    expect(days[0]).toBe("2026-11-30");
    expect(days.at(-1)).toBe("2027-01-03");
    expect(days).toHaveLength(35);
  });

  it.each([["2027-02", 28], ["2026-08", 42]])("uses only the weeks %s needs", (month, count) => {
    expect(monthDays(month)).toHaveLength(count);
  });
});

it("moves over the end of a year", () => {
  expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  expect(shiftMonth("2026-01", -1)).toBe("2025-12");
});

it("reads the clock in the brand's own time zone", () => {
  expect(dayAndTime("2026-12-31T23:30:00.000Z", "Europe/Berlin")).toEqual({ date: "2027-01-01", time: "00:30" });
  expect(dayAndTime("2026-12-31T23:30:00+00:00", "America/New_York")).toEqual({ date: "2026-12-31", time: "18:30" });
});
