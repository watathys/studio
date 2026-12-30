import { describe, expect, it } from "vitest";
import { AUDIENCES, CalendarJobPayloadSchema, IdeasRequestSchema, PurposeSchema } from "./purpose";

describe("what a video is for", () => {
  it("offers every purpose to exactly one audience", () => {
    expect(Object.values(AUDIENCES).flatMap((a) => a.purposes).sort()).toEqual([...PurposeSchema.options].sort());
  });

  it("wants to know what is new only for news", () => {
    expect(IdeasRequestSchema.safeParse({ purpose: "launch" }).success).toBe(false);
    expect(IdeasRequestSchema.safeParse({ purpose: "launch", news: "Team folders are here." }).success).toBe(true);
    expect(IdeasRequestSchema.parse({ purpose: "views" })).toEqual({ purpose: "views", news: "" });
  });

  it("reads jobs queued before purposes existed, and no broken ones", () => {
    expect(CalendarJobPayloadSchema.parse({})).toBeNull();
    expect(CalendarJobPayloadSchema.safeParse({ purpose: "launch", news: "" }).success).toBe(false);
  });
});
