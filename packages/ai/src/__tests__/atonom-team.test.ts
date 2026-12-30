import { describe, expect, it } from "vitest";
import { EMPLOYEES, SEARCHER, type Employee } from "../atonom-team/employees";
import { readResults } from "../atonom-team/read-answer";
import { researchTeam, teamThat } from "../atonom-team/run-team";
import { findTeam, setUpTeam } from "../atonom-team/set-up";
import { AtonomError } from "../clients/atonom";
import { BRIEF } from "./script-fixtures";

describe("the employees", () => {
  it("know nothing about any one client", () => {
    for (const e of EMPLOYEES) {
      expect(`${e.role} ${e.objective} ${e.instructions} ${e.expected_output}`).not.toMatch(/student|cramming|exam\b|junbi|woodwork/i);
    }
  });

  it("think with GPT-6.1, and only the one that runs searches has a tool and another model", () => {
    for (const e of EMPLOYEES.filter((x) => x !== SEARCHER)) expect(e).toMatchObject({ llm_model: "gpt-6.1-terra", tools: [] });
    expect(SEARCHER.llm_model).toMatch(/^gemini-3\.8/);
  });

  it("are updated when they exist and created when they do not, and nobody else is touched", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string | URL, init: RequestInit = {}) => {
      calls.push(`${init.method} ${String(url).replace("https://api.atonom.ai/beta/agent-teams", "")}`);
      return Response.json(init.method === "GET" ? { items: [{ id: "A4IAO-OLD", name: EMPLOYEES[0]!.name }, { id: "A4IAO-WREN", name: "Wren" }] } : { id: "x" });
    }) as typeof fetch;
    await setUpTeam({ apiKey: "k", fetchImpl });
    expect(calls).toContain("PATCH /specialists/A4IAO-OLD");
    expect(calls.filter((c) => c === "POST /specialists")).toHaveLength(EMPLOYEES.length - 1);
    expect(calls.join()).not.toMatch(/WREN|DELETE/);
    await expect(findTeam({ apiKey: "k", fetchImpl })).rejects.toThrow(/Searcher.*--setup/);
  });
});

const REDDIT = "https://www.reddit.com/r/finishing/comments/abc123/oil_v_poly/";
const LAB = "https://lab.example.gov/finish";
const SAID = "my finish is still sticky after a whole week";
const page = (title: string, link: string, text = "") => ({ title, link, text });

describe("reading the Searcher's answer", () => {
  const two = [page("Oil v poly", REDDIT, "It said \"dry\" and it was not"), page("Drying", LAB, "Oil cures by taking up oxygen.")];
  const clean = JSON.stringify({ results: two });

  it.each([
    ["clean", clean],
    ["wrapped in tags with the last bracket missing", `<response><output>${clean.slice(0, -1)}</output></response>`],
    ["with the last result not closed", `${clean.slice(0, -3)}]}`],
    ["cut off in the middle", clean.slice(0, clean.indexOf("Oil cures"))],
  ])("keeps every complete result when it is %s", (_how, answer) => {
    expect(readResults(answer)[0]).toMatchObject(two[0]!);
  });

  it("loses nothing but the bracket itself", () => {
    expect(readResults(clean.slice(0, -1)).map((r) => r.link)).toEqual([REDDIT, LAB]);
  });

  it("leaves out a result without a real link, and says so when nothing can be read", () => {
    expect(readResults(JSON.stringify({ results: [page("No link", "n/a"), two[1]] }))).toHaveLength(1);
    expect(readResults('{"results": []}')).toEqual([]);
    expect(() => readResults("I could not search.")).toThrow(/no JSON/);
  });
});

/** Answers per employee, by name. The last answer is used again. */
function room(answers: Record<string, unknown[]>) {
  const asked: { who: string; message: string }[] = [];
  const ask = async (e: Employee, message: string): Promise<string> => {
    const who = e.name.replace(" (Lore Studio)", "");
    const n = asked.filter((a) => a.who === who).length;
    asked.push({ who, message });
    const list = answers[who] ?? [];
    const answer = list[n] ?? list.at(-1);
    if (answer === undefined) throw new Error(`${who} was not expected`);
    return typeof answer === "string" ? answer : JSON.stringify(answer);
  };
  return { team: teamThat(ask), asked, of: (who: string) => asked.filter((a) => a.who === who).map((a) => a.message) };
}
const ABOUT = { brief: BRIEF, today: "2026-12-28" };

describe("what the team looks up", () => {
  it("finds sources: one says what to search for, the Searcher runs it, and only links that came back count", async () => {
    const r = room({
      "Fact Checker": [{ queries: ["oil cure oxygen"] }, { sources: [{ title: "Drying", link: LAB }, { title: "From memory", link: "https://made.up/page" }] }],
      Searcher: [{ results: [page("Drying", LAB, "Oil cures."), page("Lost", "https://www.google.com/goto?url=x")] }],
    });
    expect(await r.team.sources({ ...ABOUT, question: "Why does it stay sticky?" })).toEqual([{ title: "Drying", link: LAB }]);
    expect(r.asked.map((a) => a.who)).toEqual(["Fact Checker", "Searcher", "Fact Checker"]);
    expect(r.of("Searcher")[0]).toContain("- oil cure oxygen");
    expect(r.of("Fact Checker")[1]).toMatch(/Why does it stay sticky[^]*Oil cures/);
    expect(r.of("Fact Checker")[1]).not.toContain("google.com");
    for (const m of r.of("Fact Checker")) expect(m).toContain(BRIEF.what_it_is);
  });

  it("finds complaints, and drops words nobody wrote and words YouTube does not let us keep", async () => {
    const tube = "https://www.youtube.com/watch?v=abcdefghijk";
    const complaint = (quote: string, url: string) => ({ about: "It never dries.", quote, url, date: "2026-11-02" });
    const r = room({
      "Trend Scout": [{ queries: ["sticky finish forum"] }, { complaints: [complaint(SAID, REDDIT), complaint("words that nobody ever wrote in there", REDDIT), complaint(SAID, tube)] }],
      Searcher: [{ results: [page("Oil v poly", REDDIT, `So ${SAID}, help`), page("Video", tube, SAID)] }],
    });
    expect(await r.team.complaints(ABOUT)).toEqual([complaint(SAID, REDDIT)]);
  });

  it("only runs the searches when Claude already knows what to look for", async () => {
    const r = room({ Searcher: [{ results: [page("Drying", LAB)] }] });
    expect(await r.team.search(["Almon Strowger museum"])).toHaveLength(1);
    expect(await r.team.search([])).toEqual([]);
    expect(r.asked).toHaveLength(1);
  });

  it("asks once more when an answer cannot be read, and then names who it was", async () => {
    const good = room({ Searcher: ["Sorry, no.", { results: [page("Drying", LAB)] }] });
    expect(await good.team.search(["x"])).toHaveLength(1);
    await expect(room({ Searcher: ["Sorry, no."] }).team.search(["x"])).rejects.toThrow(/^Searcher/);
  });

  it("finds each employee in Atonom by name, once for the whole run", async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: string | URL) => {
      urls.push(String(url));
      if (/limit=/.test(String(url))) return Response.json({ items: EMPLOYEES.map((e, i) => ({ id: `A4IAO-${i}`, name: e.name })) });
      return Response.json(String(url).endsWith(":run") ? { jobs: [{ id: "J1" }] } : { status: "complete", result: JSON.stringify({ result: '{"results": []}' }) });
    }) as typeof fetch;
    const team = researchTeam("test", { apiKey: "k", fetchImpl });
    await team.search(["x"]);
    await team.search(["y"]);
    expect(urls.filter((u) => /limit=/.test(u))).toHaveLength(1);
    expect(urls[1]).toBe(`https://api.atonom.ai/beta/agent-teams/specialists/A4IAO-${EMPLOYEES.indexOf(SEARCHER)}:run`);
  });
});
