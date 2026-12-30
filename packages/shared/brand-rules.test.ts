import { describe, expect, it } from "vitest";
import { briefSourceUrls, normalizeSourceUrl } from "./brand-rules";

describe("source urls", () => {
  it("treats the same page as the same url", () => {
    expect(normalizeSourceUrl("https://Homesodabar.com/pricing/#top")).toBe("https://homesodabar.com/pricing");
  });
  it("lists the pages the facts came from, not founder-written facts", () => {
    const urls = briefSourceUrls({
      facts: [
        { fact: "Sold on Etsy", source: "https://homesodabar.com/" },
        { fact: "Started in 2025", source: null },
      ],
    });
    expect([...urls]).toEqual(["https://homesodabar.com"]);
  });
});
