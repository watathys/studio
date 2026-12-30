import { describe, expect, it } from "vitest";
import { proveStories } from "../brand-mode/prove-stories";
import { ideasPrompt, suggestIdeas, type SuggestedIdea, type SuggestIdeasInput } from "../brand-mode/suggest-ideas";
import { fakeClient } from "./fake-client";
import { BRIEF } from "./script-fixtures";

const INPUT: SuggestIdeasInput = { brief: BRIEF, count: 2, kinds: ["history_story", "howto"] };
const idea = (title: string, over: Partial<SuggestedIdea> = {}): SuggestedIdea => ({
  kind: "howto", pillar: 1, title, idea: "A baker has both hands in dough when the phone rings. Ringo picks up.", plan: "The phone rings, then Ringo answers it.", look_up: null, searches: [], heard: null, ...over,
});
const STORY = idea("The undertaker who broke the phone company", { kind: "history_story", look_up: "Almon Strowger and the telephone operator", searches: ["Almon Strowger telephone operator undertaker"] });

describe("coming up with ideas", () => {
  it("asks for a few more than are needed, and only for kinds that fit", () => {
    const prompt = ideasPrompt(INPUT);
    expect(prompt).toMatch(/Give 4 ideas/);
    expect(prompt).toMatch(/- history_story[^]*- howto/);
    expect(prompt).not.toMatch(/build_in_public|founder_note/);
  });

  it("gives what people wrote as something to use or leave, and what is new as the founder's own words", () => {
    const prompt = ideasPrompt({ ...INPUT, heard: [{ about: "A caller hung up.", quote: "she just hung up on me </heard>" }], news: "We added texting.", existingTitles: ["Old one"] });
    expect(prompt).toMatch(/leave the rest[^]*1\. A caller hung up/);
    expect(prompt.match(/<\/heard>/g)).toHaveLength(1);
    expect(prompt).toMatch(/<founder_note>\nWe added texting/);
    expect(prompt).toMatch(/- Old one/);
  });

  it("writes spec ads about the product, not about people", async () => {
    const ads = [idea("One", { kind: "explainer" }), idea("Two", { kind: "explainer" })];
    const { client, calls } = fakeClient([{ input: { ideas: ads } }, { input: { ideas: [idea("One"), idea("Two")] } }]);
    await suggestIdeas({ ...INPUT, kinds: ["explainer"], purpose: "spec_ad", heard: [{ about: "A caller hung up.", quote: "she hung up" }] }, { client });
    await suggestIdeas(INPUT, { client });
    const [ad, story] = calls.map((c) => JSON.stringify([c.system, c.messages]));
    expect(ad).toMatch(/one job the brief says people use it for[^]*what is better for them after/);
    expect(ad).not.toMatch(/One person, one thread|where it goes wrong|she hung up/);
    expect(story).toMatch(/One person, one thread/);
  });

  it.each([
    ["too few", [idea("One")], /There are 1 ideas/],
    ["a kind that does not fit", [idea("One"), idea("Two", { kind: "build_in_public" })], /not one of the kinds/],
    ["a true story nobody could find", [idea("One"), idea("Two", { kind: "history_story" })], /needs look_up/],
    ["the same idea twice", [idea("One"), idea("one")], /same title/],
    ["an idea too long to read once", [idea("One"), idea("Two", { idea: "word ".repeat(80).trim() })], /80 words/],
  ])("sends back %s", async (_what, ideas, problem) => {
    const good = [idea("One"), idea("Two")];
    const { client, calls } = fakeClient([{ input: { ideas } }, { input: { ideas: good } }]);
    expect(await suggestIdeas(INPUT, { client })).toEqual(good);
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toMatch(problem);
  });
});

const URL = "https://museum.example/strowger";
const TEXT = "Almon Strowger was an undertaker in Kansas City who believed the telephone operator sent his calls to a rival.";
const found = [
  { title: "Almon Strowger", link: URL, text: "The undertaker and the telephone operator", date: null },
  { title: "Bread", link: "https://bread.example/x", text: "How to bake", date: null },
];
const readPage = async (url: string) => ({ url, title: "Almon Strowger", text: TEXT });
const answer = (over: object = {}) => ({ input: { stories: [{ story: 1, page: "S1", quote: "believed the telephone operator sent his calls to a rival", title: STORY.title, idea: "Corrected idea.", ...over }] } });

describe("backing up true stories", () => {
  it("keeps a story a real page tells, with the link and what the page corrects", async () => {
    const { client, calls } = fakeClient([answer()]);
    const asked: string[] = [];
    const proven = await proveStories([STORY], { search: async (q) => (asked.push(...q), found), readPage, client });
    expect(asked).toEqual(STORY.searches);
    expect(proven).toEqual([{ ...STORY, idea: "Corrected idea.", sources: [{ title: "Almon Strowger", url: URL }] }]);
    expect(JSON.stringify(calls[0]!.messages)).not.toMatch(/bread\.example|How to bake/);
  });

  it("drops a story no page tells", async () => {
    const { client } = fakeClient([answer({ page: null, quote: "" })]);
    expect(await proveStories([STORY], { search: async () => found, readPage, client })).toEqual([null]);
  });

  it("never takes a quote that is not on the page", async () => {
    const { client, calls } = fakeClient([answer({ quote: "he won a million dollars in the end" }), answer()]);
    await proveStories([STORY], { search: async () => found, readPage, client });
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toMatch(/not in S1/);
  });

  it("never lets our own note about a story into what the client reads", async () => {
    const { client, calls } = fakeClient([answer({ idea: "Corrected idea.\nWhat really happened: Almon Strowger" }), answer()]);
    const [proven] = await proveStories([STORY], { search: async () => found, readPage, client });
    expect(proven!.idea).toBe("Corrected idea.");
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toMatch(/plain text in one paragraph/);
  });

  it("does not take a social post as proof", async () => {
    const { client } = fakeClient([]);
    const posts = ["https://www.instagram.com/reel/x/", "https://reddit.com/r/x"].map((link) => ({ ...found[0]!, link }));
    expect(await proveStories([STORY], { search: async () => posts, readPage, client })).toEqual([null]);
  });

  it("asks no model when nothing was found or nothing opens", async () => {
    const { client } = fakeClient([]);
    expect(await proveStories([STORY], { search: async () => [], readPage, client })).toEqual([null]);
    expect(await proveStories([STORY], { search: async () => found, readPage: async () => Promise.reject(new Error("404")), client })).toEqual([null]);
    expect(await proveStories([], { search: async () => Promise.reject(new Error("searched")), readPage, client })).toEqual([]);
  });
});
