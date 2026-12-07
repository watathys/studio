import { describe, expect, it } from "vitest";
import { WaitlistEntrySchema } from "./waitlist";

describe("WaitlistEntrySchema", () => {
  it("normalises email and strips @ from the handle", () => {
    const r = WaitlistEntrySchema.parse({
      email: "  Ada@Example.COM ",
      idea: "A story about a lighthouse keeper",
      instagramHandle: "@ada.makes",
    });
    expect(r.email).toBe("ada@example.com");
    expect(r.instagramHandle).toBe("ada.makes");
  });

  it("allows an empty handle", () => {
    const r = WaitlistEntrySchema.parse({ email: "a@b.co", idea: "heist story", instagramHandle: "" });
    expect(r.instagramHandle).toBe("");
  });

  it("rejects bad input", () => {
    expect(WaitlistEntrySchema.safeParse({ email: "nope", idea: "x", instagramHandle: "has space" }).success).toBe(false);
  });
});
