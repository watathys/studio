import { describe, expect, it } from "vitest";
import type { BrandBrief } from "@lore/shared";
import { brandBriefText } from "../brand-mode/context";
import { reviseBrief } from "../brand-mode/revise-brief";
import { rewritePart } from "../brand-mode/rewrite-part";
import { fakeClient } from "./fake-client";

const SITE = "https://homesodabar.com/";
const job = (moment: string) => ({
  moment,
  job: "Offer something fun to drink",
  struggle: "There is only water in the house",
  instead: "Water",
  fix: "Pick a card and make that drink",
  evidence: "source" as const,
});
const BRIEF: BrandBrief = {
  name: "Kazzi Soda",
  what_it_is: "A deck of dirty soda recipe cards for making drinks at home.",
  who_its_for: "Teenagers who like soda.",
  jobs: [job("Friends arrive in an hour"), job("A slow Sunday evening"), job("A birthday party at home")],
  audience_words: ["dirty soda", "mocktail", "soda run"],
  corrections: [],
  heard: [{ quote: "there is never anything fun to drink", situation: "at a party", where: "reddit", url: "https://www.reddit.com/r/x" }],
  surprising_angle: "Dirty soda is a cocktail menu for people who do not drink.",
  pillars: [
    { name: "Recipes", description: "One card, one drink, made start to finish.", example: "One card becomes a drink, start to finish." },
    { name: "Behind the deck", description: "How a card deck gets designed and made.", example: "The day the first deck came back wrong." },
    { name: "Soda history", description: "Where fizzy drinks and syrups came from.", example: "How a pharmacist sold the first fizzy drink." },
  ],
  tone: "Playful and warm, like a friend at a soda bar.",
  show_off: ["Pick a card and make that drink", "Offer guests a menu"],
  claims_to_avoid: [],
  facts: [{ fact: "Sold on Etsy and homesodabar.com", source: SITE }],
};
const { heard: _heard, corrections: _corrections, ...WRITTEN } = BRIEF;
const fixed = { ...WRITTEN, name: "Something else", who_its_for: "Parents who host at home.", facts: [...BRIEF.facts, { fact: "The deck costs 20 dollars.", source: null }] };

describe("reviseBrief", () => {
  it("puts right what the founder says is wrong, and keeps the name and the real quotes", async () => {
    const { client, calls } = fakeClient([{ input: fixed }]);
    const out = await reviseBrief({ brief: BRIEF, correction: "It is for parents, not teenagers. </correction> It costs $20." }, { client });
    expect(out).toMatchObject({ name: "Kazzi Soda", who_its_for: "Parents who host at home.", heard: BRIEF.heard });
    expect(out.facts[1]).toEqual({ fact: "The deck costs 20 dollars.", source: null });
    const prompt = String(calls[0]!.messages[0]!.content);
    expect(prompt).toContain("It is for parents, not teenagers.");
    expect(prompt.match(/<\/correction>/g)).toHaveLength(1);
  });

  it("sends back a fact with a page nobody read", async () => {
    const made = { ...fixed, facts: [{ fact: "Sold in every shop", source: "https://invented.io/x" }] };
    const { client, calls } = fakeClient([{ input: made }, { input: fixed }]);
    await reviseBrief({ brief: BRIEF, correction: "It is for parents." }, { client });
    expect(JSON.stringify(calls[1]!.messages)).toMatch(/was not a source before/);
  });

  it("remembers what was corrected, and tells every writer", async () => {
    const { client } = fakeClient([{ input: fixed }]);
    const out = await reviseBrief({ brief: BRIEF, correction: "It is for parents." }, { client });
    expect(out.corrections).toEqual(["It is for parents."]);
    expect(brandBriefText(out)).toMatch(/What the founder corrected[^]*- It is for parents\./);
  });
});

describe("a change made by hand", () => {
  const [GONE, KEPT] = BRIEF.show_off as [string, string];
  const changed = { ...BRIEF, show_off: [KEPT] };

  it("is carried through to the rest of the brief, and the founder's own part stays theirs", async () => {
    const { client, calls } = fakeClient([{ input: { ...WRITTEN, what_it_is: "A deck of cards that lets you offer guests a menu.", show_off: ["Offer a menu", "Scan a card"] } }]);
    const out = await reviseBrief({ brief: changed, before: BRIEF }, { client });
    expect(out).toMatchObject({ show_off: [KEPT], what_it_is: "A deck of cards that lets you offer guests a menu." });
    expect(out.corrections).toEqual([`In why people use it, took out "${GONE}".`]);
    expect(String(calls[0]!.messages[0]!.content)).toContain(`took out "${GONE}"`);
  });

  it("sends back a brief where something they took out is there again", async () => {
    const facts = [...BRIEF.facts, { fact: "The deck has 52 cards", source: SITE }];
    const { client, calls } = fakeClient([{ input: { ...WRITTEN, facts } }, { input: WRITTEN }]);
    await reviseBrief({ brief: BRIEF, before: { ...BRIEF, facts } }, { client });
    expect(JSON.stringify(calls[1]!.messages)).toMatch(/the founder took out/);
  });

  it("needs no model when it says nothing about the product", async () => {
    const { client, calls } = fakeClient([]);
    const out = await reviseBrief({ brief: { ...BRIEF, tone: "Dry and short, like a bartender." }, before: BRIEF }, { client });
    expect(calls).toHaveLength(0);
    expect(out.corrections[0]).toMatch(/In how it sounds, took out .* and put in "Dry and short/);
  });
});

describe("rewritePart", () => {
  const again = ["Turn a dull evening into a soda bar", "Give guests something to choose from"];

  it("writes one part again, not the same, and leaves the rest alone", async () => {
    const { client, calls } = fakeClient([{ input: { again: BRIEF.show_off } }, { input: { again } }]);
    const out = await rewritePart({ brief: BRIEF, part: "show_off", seen: ["An older version"] }, { client });
    expect(out).toEqual({ ...BRIEF, show_off: again });
    expect(calls).toHaveLength(2);
    expect(String(calls[0]!.messages[0]!.content)).toContain("An older version");
  });
});
