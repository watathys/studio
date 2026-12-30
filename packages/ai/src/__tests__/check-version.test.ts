import { describe, expect, it } from "vitest";
import { checkVersion, type CheckInput } from "../scripts/check-version";
import { fakeClient } from "./fake-client";
import { BRIEF } from "./script-fixtures";

const URL = "https://museum.example/strowger";
const TEXT = "Almon Strowger ran a funeral home in Kansas City. He built his first switch from a collar box and some straight pins.";
const readPage = async (url: string) => ({ url, title: "Almon Strowger", text: TEXT });
const INPUT: CheckInput = {
  brief: BRIEF,
  hook: { spoken: "A funeral director got so angry he broke the phone company.", on_screen: "He broke the phone company" },
  lines: [
    { line: "Almon Strowger runs funerals in Chicago.", source_url: URL },
    { line: "He builds a machine out of a collar box and pins.", source_url: URL },
    { line: "These days shops just let Ringo pick up." },
  ],
};
const PROOF = { item: "Line 2", page: "S1", quote: "first switch from a collar box and some straight pins" };
const FIX = { item: "Line 1", after: "Almon Strowger runs funerals in Kansas City.", why: "The page says Kansas City." };
const reply = (over: object = {}) => ({ input: { proven: [PROOF], fixes: [FIX], warning: "", ...over } });

describe("checking the version that was picked", () => {
  it("repairs what the page does not say, and shows what it was", async () => {
    const { client, calls } = fakeClient([reply()]);
    const check = await checkVersion(INPUT, { client, readPage });
    expect(calls).toHaveLength(1);
    expect(check.changes).toEqual([{ item: "Line 1", before: INPUT.lines[0]!.line, after: FIX.after, why: FIX.why }]);
    expect(check.proof).toEqual([{ item: "Line 2", url: URL, quote: PROOF.quote }]);
    expect(check.warning).toBe("");
  });

  it("opens nothing for a video about the client, and checks it against the brief", async () => {
    const { client, calls } = fakeClient([reply({ proven: [], fixes: [] })]);
    const input = { ...INPUT, lines: [{ line: "The phone rings, and Ringo takes a message." }] };
    const check = await checkVersion(input, { client, readPage: async () => Promise.reject(new Error("opened a page")) });
    expect(check).toEqual({ changes: [], warning: "", proof: [] });
    expect(JSON.stringify(calls[0]!.system)).toMatch(/takes a message/);
  });

  it.each([
    ["a quote that is not on the page", { proven: [{ ...PROOF, quote: "he sold the whole thing for a million" }] }, /quote is not in S1/],
    ["a line with a page nobody looked at", { proven: [] }, /Line 2: it has a page/],
    ["a fix that takes the story back", { fixes: [{ ...FIX, after: "The story goes that Almon runs funerals." }] }, /tell it straight/],
    ["an item that does not exist", { fixes: [FIX, { ...FIX, item: "Line 9" }] }, /Line 9: there is no such item/],
  ])("sends back %s", async (_what, over, problem) => {
    const { client, calls } = fakeClient([reply(over), reply()]);
    await checkVersion(INPUT, { client, readPage });
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toMatch(problem);
  });

  it("says so when a page does not open, and does not make up a problem for it", async () => {
    const { client } = fakeClient([reply({ proven: [], fixes: [] })]);
    const check = await checkVersion(INPUT, { client, readPage: async () => Promise.reject(new Error("503")) });
    expect(check.warning).toMatch(/One page this script uses did not open/);
    expect(check.changes).toEqual([]);
  });

  it("never passes a script when no usable answer comes back", async () => {
    const bad = reply({ proven: [] });
    await expect(checkVersion(INPUT, { client: fakeClient([bad, bad, bad]).client, readPage })).rejects.toThrow(/submit_check/);
  });
});
