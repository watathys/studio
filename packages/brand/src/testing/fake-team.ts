import type { ResearchTeam } from "@lore/ai";
import type { ResearchDeps } from "../engine/script";
import { FAKE_PAGE_TEXT, HISTORY_URL } from "./fake-model";

export type FakeTeam = ResearchDeps & { asked: { job: keyof ResearchTeam; what: string }[] };

/** A stand-in for the research team in Atonom: it finds the one page every fake answer rests on. `over` replaces what it does; `asked` keeps what it was asked. */
export function fakeTeam(over: Partial<ResearchTeam> & Partial<Pick<ResearchDeps, "readPage">> = {}): FakeTeam {
  const asked: FakeTeam["asked"] = [];
  const page = { title: "Gas in liquids", link: HISTORY_URL, text: "true surprising story soda", date: null };
  const team: ResearchTeam = {
    search: async (queries) => (asked.push({ job: "search", what: queries.join("; ") }), (over.search ?? (async () => [page]))(queries)),
    sources: async (about) => (asked.push({ job: "sources", what: about.question }), (over.sources ?? (async () => [page]))(about)),
    complaints: async (about) => (asked.push({ job: "complaints", what: about.today }), (over.complaints ?? (async () => []))(about)),
  };
  return { asked, team: () => team, readPage: over.readPage ?? (async (url) => ({ url, title: page.title, text: FAKE_PAGE_TEXT })) };
}
