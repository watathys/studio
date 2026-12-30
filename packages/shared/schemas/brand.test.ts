import { describe, expect, it } from "vitest";
import {
  BrandBriefSchema,
  BriefDraftSchema,
  BrandSettingsSchema,
  CONTENT_KIND_LABELS,
  ContentKindSchema,
  FORMAT_OF_KIND,
  BriefJobPayloadSchema,
  NewBrandSchema,
  OwnWordsSchema,
  PostTimeSchema,
  ReportNarrativeSchema,
  TimeZoneSchema,
} from "./brand";
import { ProjectFormatSchema } from "./db/project";

const brief = {
  name: "Kazzi Soda",
  what_it_is: "A deck of dirty soda recipe cards, like cocktail cards but for soda.",
  who_its_for: "People who want a fun drink at home without alcohol.",
  surprising_angle: "Dirty soda is a cocktail menu for people who do not drink.",
  pillars: [
    { name: "Recipes", description: "One card, one drink, made start to finish." },
    { name: "Behind the deck", description: "How a card deck gets designed and made." },
    { name: "Soda history", description: "Where fizzy drinks and syrups came from." },
  ],
  tone: "Playful and warm, like a friend at a soda bar.",
  claims_to_avoid: ["Healthier than other drinks"],
  facts: [{ fact: "Sold on Etsy and homesodabar.com", source: "https://homesodabar.com/" }],
};

describe("BrandBriefSchema", () => {
  it("reads a brief written before moments existed, with none", () => {
    const parsed = BrandBriefSchema.parse(brief);
    expect(parsed.jobs).toEqual([]);
    expect(parsed.audience_words).toEqual([]);
    expect(parsed.heard).toEqual([]);
    expect(parsed.show_off).toEqual([]);
    expect(parsed.pillars.map((p) => p.example)).toEqual(["", "", ""]);
  });

  it("asks the writer for an example of each theme and for what to show off", () => {
    const written = BriefDraftSchema.safeParse(brief);
    const missing = written.success ? [] : written.error.issues.map((i) => i.path.join("."));
    expect(missing).toEqual(expect.arrayContaining(["pillars.0.example", "show_off"]));
  });

  it("drops the list of banned words that older briefs still carry", () => {
    expect(BrandBriefSchema.parse({ ...brief, words_to_avoid: ["seamless"] })).not.toHaveProperty("words_to_avoid");
  });

  it("never asks the brief writer for the quotes: they come from the research", () => {
    expect(Object.keys(BriefDraftSchema.shape)).not.toContain("heard");
  });

  it("takes a complete brief", () => {
    expect(BrandBriefSchema.safeParse(brief).success).toBe(true);
  });
  it("needs exactly three pillars", () => {
    expect(BrandBriefSchema.safeParse({ ...brief, pillars: brief.pillars.slice(0, 2) }).success).toBe(false);
    expect(BrandBriefSchema.safeParse({ ...brief, pillars: [...brief.pillars, brief.pillars[0]] }).success).toBe(false);
  });
  it("lets a founder-written fact have no source, but not a made-up one", () => {
    expect(BrandBriefSchema.safeParse({ ...brief, facts: [{ fact: "We started in 2025", source: null }] }).success).toBe(true);
    expect(BrandBriefSchema.safeParse({ ...brief, facts: [{ fact: "We started in 2025", source: "yesterday" }] }).success).toBe(false);
  });
  it("trims what people type", () => {
    expect(BrandBriefSchema.parse({ ...brief, name: "  Kazzi  " }).name).toBe("Kazzi");
  });
});

describe("kinds", () => {
  it("each map to a project format the pipeline knows", () => {
    for (const k of ContentKindSchema.options) {
      expect(ProjectFormatSchema.options).toContain(FORMAT_OF_KIND[k]);
      expect(CONTENT_KIND_LABELS[k]).toBeTruthy();
    }
  });
});

describe("forms", () => {
  it("checks the post time and the time zone", () => {
    expect(PostTimeSchema.safeParse("18:30").success).toBe(true);
    expect(PostTimeSchema.safeParse("6:30").success).toBe(false);
    expect(PostTimeSchema.safeParse("24:00").success).toBe(false);
    expect(TimeZoneSchema.safeParse("Europe/Berlin").success).toBe(true);
    expect(TimeZoneSchema.safeParse("Mars/Olympus").success).toBe(false);
  });
  it("wants an installation and a repo for GitHub, a URL for a website", () => {
    expect(NewBrandSchema.safeParse({ source_kind: "website", name: "x", source_url: "https://homesodabar.com" }).success).toBe(true);
    expect(NewBrandSchema.safeParse({ source_kind: "website", name: "x", source_url: "homesodabar" }).success).toBe(false);
    expect(NewBrandSchema.safeParse({ source_kind: "github", name: "x", github_repo: "a/b" }).success).toBe(false);
    expect(
      NewBrandSchema.safeParse({ source_kind: "github", name: "x", github_installation_id: "11111111-1111-4111-8111-111111111111", github_repo: "junbi/junbi" }).success,
    ).toBe(true);
    expect(
      NewBrandSchema.safeParse({ source_kind: "github", name: "x", github_installation_id: "11111111-1111-4111-8111-111111111111", github_repo: "../etc" }).success,
    ).toBe(false);
  });
  it("takes the settings form, and refuses a time that does not exist", () => {
    const settings = { name: "x", voice_id: null, post_time: "18:00", timezone: "UTC", post_trial: true };
    expect(BrandSettingsSchema.parse(settings)).toEqual(settings);
    expect(BrandSettingsSchema.safeParse({ ...settings, post_time: "25:00" }).success).toBe(false);
  });
});

describe("ReportNarrativeSchema", () => {
  it("needs something that worked and something to make next", () => {
    expect(ReportNarrativeSchema.safeParse({ headline: "A calm first month", what_worked: [], what_didnt: [], hook_lessons: [], next: [] }).success).toBe(false);
  });
});

describe("a founder's own words", () => {
  it("is one short text, trimmed, and says in plain words when it is missing or too long", () => {
    expect(OwnWordsSchema.parse("  Recipe cards for people who love soda. ")).toBe("Recipe cards for people who love soda.");
    expect(OwnWordsSchema.safeParse("  ").error?.issues[0]?.message).toMatch(/sentence or two/);
    expect(OwnWordsSchema.safeParse("x".repeat(1501)).error?.issues[0]?.message).toMatch(/1500/);
  });

  it("is missing from brief jobs queued before we asked", () => {
    expect(BriefJobPayloadSchema.parse({})).toEqual({ own_words: null });
  });
});
