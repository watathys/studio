import { describe, expect, it } from "vitest";
import { deleteSiteLogin, ensureRecorder, filmedOf, pagesOf, RECORDER_NAME, runRecorder } from "../site-film";
import { RECORDER_CODE } from "../site-film/recorder";

type Answer = { status?: number; body: unknown };
/** Answers by method and end of the path; a list is used up one by one, its last answer stays. */
function atonom(answers: Record<string, Answer[]>) {
  const requests: { route: string; body: unknown }[] = [];
  const fetchImpl = (async (url: string | URL, init: RequestInit = {}) => {
    const route = `${init.method} ${String(url).replace("https://api.atonom.ai/beta/browser", "")}`;
    requests.push({ route, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const queue = answers[route];
    if (!queue) throw new Error(`unexpected ${route}`);
    const a = queue.length > 1 ? queue.shift()! : queue[0]!;
    return a.status === 204 ? new Response(null, { status: 204 }) : Response.json(a.body, { status: a.status ?? 200 });
  }) as typeof fetch;
  return { o: { apiKey: "k", fetchImpl, pollMs: 0 }, requests };
}
const LIST = "GET /procedures?limit=100";
const draft = (code: string, state = "ready") => ({ body: { id: "D-1", state, review: { procedure: { steps: [{ playwright_code: code }] } } } });

describe("ensureRecorder", () => {
  it("uses the recorder that is already there", async () => {
    const { o, requests } = atonom({ [LIST]: [{ body: { items: [{ id: "R-1", name: RECORDER_NAME }] } }] });
    expect(await ensureRecorder(o)).toBe("R-1");
    expect(requests).toHaveLength(1);
  });
  it("puts it there the first time", async () => {
    const { o } = atonom({
      [LIST]: [{ body: { items: null } }],
      "POST /procedure-drafts": [{ body: { id: "D-1", state: "generating" } }],
      "GET /procedure-drafts/D-1": [{ body: { id: "D-1", state: "generating" } }, draft(RECORDER_CODE)],
      "POST /procedure-drafts/D-1:resolve": [{ body: {} }],
      "POST /procedure-drafts/D-1:finalize": [{ body: { id: "R-2" } }],
    });
    expect(await ensureRecorder(o)).toBe("R-2");
  });
  it("does not save code that came back changed", async () => {
    const { o, requests } = atonom({
      [LIST]: [{ body: { items: [] } }],
      "POST /procedure-drafts": [{ body: { id: "D-1", state: "generating" } }],
      "GET /procedure-drafts/D-1": [draft(RECORDER_CODE.replace("timeout: 8000", "timeout: 9000"))],
    });
    await expect(ensureRecorder(o)).rejects.toThrow(/changed the code/);
    expect(requests.some((r) => r.route.endsWith(":finalize"))).toBe(false);
  });
});

describe("runRecorder", () => {
  const RUN = "POST /sessions:run", LOOK = "GET /sessions/S-1";
  const active = { body: { id: "S-1", status: "active" } };
  const done = (events: unknown, recording_url: string | null = null) => ({ body: { id: "S-1", status: "complete", recording_url, outputs: [{ output_params: { events: JSON.stringify(events) } }] } });
  const input = { recorderId: "R-1", startUrl: "https://notes.test/", scenes: [{ id: "a" }], loginId: "L-1" };

  it("signs in with the saved login and waits for the film", async () => {
    const film = { film: [{ at: "marker", ms: 0, box: null }] };
    const { o, requests } = atonom({ [RUN]: [active], [LOOK]: [active, done(film), done(film, "https://files.test/a.mp4")] });
    const out = await runRecorder(input, o);
    expect(out.recordingUrl).toBe("https://files.test/a.mp4");
    expect(filmedOf(out.events)).toHaveLength(1);
    expect(requests[0]!.body).toMatchObject({ identity_ids: ["L-1"] });
  });
  it("does not wait for a film when it only looked", async () => {
    const pages = { pages: [{ path: "/", title: "", headings: [], controls: [], text: "" }] };
    const { o } = atonom({ [RUN]: [active], [LOOK]: [done(pages)] });
    const out = await runRecorder({ ...input, scenes: [], loginId: null }, o);
    expect([out.recordingUrl, pagesOf(out.events).length]).toEqual([null, 1]);
  });
  it("says why a session failed", async () => {
    const { o } = atonom({ [RUN]: [active], [LOOK]: [{ body: { id: "S-1", status: "error", logs: { procedure_events: [{ error: { type: "timeout", message: "page did not load" } }] } } }] });
    await expect(runRecorder(input, o)).rejects.toThrow(/timeout: page did not load/);
  });
});

describe("demo logins", () => {
  it("is fine with a login that is already gone, not with other trouble", async () => {
    await expect(deleteSiteLogin("L-1", atonom({ "DELETE /identities/L-1": [{ status: 404, body: {} }] }).o)).resolves.toBeUndefined();
    await expect(deleteSiteLogin("L-1", atonom({ "DELETE /identities/L-1": [{ status: 500, body: {} }] }).o)).rejects.toThrow("500");
  });
});
