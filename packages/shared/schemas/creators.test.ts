import { describe, expect, it } from "vitest";
import {
  CreatorApplicationSchema,
  CreatorLinksSchema,
  HandleSchema,
  ViewProofInputSchema,
  formatUsd,
  previewPath,
  previousMonthPeriod,
  submissionIsBusy,
  submissionIsOpen,
  submissionPaths,
} from "./creators";

describe("creator application", () => {
  const ok = {
    handle: "ada-draws",
    public_name: "Ada Draws",
    pitch: "I make hand-painted dioramas for short films.",
    portfolio_url: "https://ada.example.com",
    bio: "",
    links: [{ label: "Instagram", url: "https://instagram.com/ada" }],
  };

  it("accepts a complete application", () => {
    expect(CreatorApplicationSchema.safeParse(ok).success).toBe(true);
  });

  it.each(["ab", "-ada", "ada-", "Ada", "ada draws", "a".repeat(31)])("refuses the handle %j", (h) => {
    expect(HandleSchema.safeParse(h).success).toBe(false);
  });

  it("only takes http(s) links, because they are shown to the public", () => {
    for (const url of ["javascript:alert(1)", "data:text/html,hi", "ftp://x.example.com", "mailto:a@b.co"]) {
      expect(CreatorLinksSchema.safeParse([{ label: "x", url }]).success, url).toBe(false);
    }
    expect(CreatorLinksSchema.safeParse(Array.from({ length: 7 }, () => ({ label: "x", url: "https://a.example.com" }))).success).toBe(false);
  });

  it("asks for a real pitch", () => {
    expect(CreatorApplicationSchema.safeParse({ ...ok, pitch: "short" }).success).toBe(false);
  });
});

describe("view proof input", () => {
  it("turns the form's text into a whole number and wants a link", () => {
    const r = ViewProofInputSchema.parse({ claimed_views: "1250000", evidence_url: "https://instagram.com/reel/x", note: "" });
    expect(r.claimed_views).toBe(1_250_000);
    expect(ViewProofInputSchema.safeParse({ claimed_views: "0", evidence_url: null, note: "" }).success).toBe(false);
    expect(ViewProofInputSchema.safeParse({ claimed_views: "1.5", evidence_url: null, note: "" }).success).toBe(false);
  });
});

describe("money and months", () => {
  it("formats cents as dollars", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(1234)).toBe("$12.34");
    expect(formatUsd(123456789)).toBe("$1,234,567.89");
    expect(formatUsd(-250)).toBe("-$2.50");
  });

  it("covers the month before the run", () => {
    expect(previousMonthPeriod(new Date("2026-12-05T09:00:00Z"))).toBe("2026-11-01");
    expect(previousMonthPeriod(new Date("2027-01-01T00:00:00Z"))).toBe("2026-12-01");
    expect(previousMonthPeriod(new Date("2026-03-31T23:59:59Z"))).toBe("2026-02-01");
  });
});

describe("submission status", () => {
  it("knows when the machine is busy and when the creator may upload again", () => {
    expect(submissionIsBusy("checking")).toBe(true);
    expect(submissionIsBusy("in_review")).toBe(false);
    expect(submissionIsOpen("in_review")).toBe(true);
    expect(submissionIsOpen("failed")).toBe(false);
    expect(submissionIsOpen("changes_requested")).toBe(false);
  });
});

describe("storage paths", () => {
  it("keeps everything of a submission under the creator and the submission", () => {
    const p = submissionPaths("c1", "s1");
    expect(p.archive).toBe("c1/s1/pack.zip");
    expect(p.bundle).toBe("c1/s1/out/pack.js");
    expect(p.still("stills/story-01.png")).toBe("c1/s1/out/stills/story-01.png");
    expect(p.reference("references/a.png")).toBe("c1/s1/out/references/a.png");
    expect(previewPath("paper-lanterns", 2, "stills/a.png")).toBe("paper-lanterns/v2/stills/a.png");
  });
});
