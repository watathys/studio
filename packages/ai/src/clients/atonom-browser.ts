import { LoginStatusSchema } from "@lore/shared";
import { z } from "zod";
import { AtonomError, atonomCall, canPass, pathPart, type AtonomOptions } from "./atonom";
import type { SiteLogin } from "./atonom-sign-in";
import { RECORDER_CODE, RECORDER_NAME } from "../site-film/recorder";

/** Atonom's browser: it signs in to a site with a saved login and runs code we wrote, to film the site or to read it. */
type Options = AtonomOptions & { pollMs?: number };

const POLL_MS = 5000;
const WRITE_TIMEOUT_MS = 10 * 60_000;
const RUN_TIMEOUT_MS = 8 * 60_000;
/** The film is there a little after the session ends. */
const RECORDING_TIMEOUT_MS = 3 * 60_000;
const MAX_POLL_FAILURES = 5;
const PAGE_SIZE = 100;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const get = (path: string, o: Options) => atonomCall(path, { method: "GET" }, o);
const post = (path: string, body: unknown, o: Options) => atonomCall(path, { method: "POST", body: JSON.stringify(body) }, o);

/** Asks again until `done` gives an answer. A look that fails for a passing reason is only a look missed. */
async function until<T>(ask: () => Promise<unknown>, done: (answer: unknown) => T | undefined, timeoutMs: number, late: string, o: Options): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let failures = 0;
  while (Date.now() < deadline) {
    try {
      const value = done(await ask());
      if (value !== undefined) return value;
      failures = 0;
    } catch (e: unknown) {
      if (!canPass(e) || ++failures >= MAX_POLL_FAILURES) throw e;
    }
    await sleep(o.pollMs ?? POLL_MS);
  }
  throw new AtonomError(late);
}

// ---------------------------------------------------------------- recorder --

const ListSchema = z.object({ items: z.array(z.object({ id: z.string(), name: z.string() })).nullable() });
const DraftSchema = z.object({
  id: z.string(),
  state: z.string(),
  review: z.object({ procedure: z.object({ steps: z.array(z.object({ playwright_code: z.string().nullish() })).nullable() }) }).nullish(),
});

/** Code of ours that Atonom keeps and runs. Change the code, change the name: it is only ever looked up by name. */
export type SavedCode = {
  name: string;
  description: string;
  code: string;
  /** What each input and the one output are for. All of them are strings. */
  inputs: Record<string, string>;
  output: { name: string; description: string };
};

const savePrompt = ({ inputs, output, code }: SavedCode) => `Make a procedure with exactly one step.
Step 1, name record: use the Playwright code below exactly as written, character for character. It reads the string inputs ${Object.keys(inputs).join(" and ")}, and returns one string output called ${output.name}.
The procedure has exactly those inputs and that one output. Do not try it out on any site, and do not improve, shorten or reformat the code.

${code}`;

const RECORDER: SavedCode = {
  name: RECORDER_NAME,
  description: "Lore Studio: films a client's website from a list of steps.",
  code: RECORDER_CODE,
  inputs: { start_url: "The page to start on.", scenes: "JSON list of what to do. An empty list only looks at the site." },
  output: { name: "events", description: "JSON text: what was seen or done, and when." },
};
const squeezed = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, "");

export const ensureRecorder = (o: Options): Promise<string> => ensureCode(RECORDER, o);

/** The id our code has in this Atonom account. It is put there the first time, which takes a minute or two. */
export async function ensureCode(saved: SavedCode, o: Options): Promise<string> {
  const { items } = ListSchema.parse(await get(`/browser/procedures?limit=${PAGE_SIZE}`, o));
  const have = items?.find((p) => p.name === saved.name);
  if (have) return have.id;

  const text = (name: string, description: string) => ({ name, type: "string", required: true, description });
  const begun = DraftSchema.parse(await post("/browser/procedure-drafts", {
    name: saved.name,
    description: saved.description,
    prompt: savePrompt(saved),
    input_parameters: Object.entries(saved.inputs).map(([name, description]) => text(name, description)),
    output_parameters: [text(saved.output.name, saved.output.description)],
  }, o));
  const draft = `/browser/procedure-drafts/${pathPart(begun.id)}`;
  const settled = () => until(() => get(draft, o), (a) => { const d = DraftSchema.parse(a); return d.state === "generating" ? undefined : d; }, WRITE_TIMEOUT_MS, `Atonom did not finish saving ${saved.name}`, o);
  const steps = (await settled()).review?.procedure.steps ?? [];
  // Atonom's AI copies the code. One changed character could press something it should not, so only an exact copy is kept.
  if (steps.length !== 1 || squeezed(steps[0]?.playwright_code) !== squeezed(saved.code)) throw new AtonomError(`Atonom changed the code of ${saved.name}, so it was not saved`);
  await post(`${draft}:resolve`, { kind: "confirm" }, o);
  await settled();
  return z.object({ id: z.string() }).parse(await post(`${draft}:finalize`, {}, o)).id;
}

// ------------------------------------------------------------------- films --

const SessionSchema = z.object({
  id: z.string(),
  status: z.enum(["active", "complete", "error"]),
  recording_url: z.string().nullish(),
  outputs: z.array(z.object({ output_params: z.record(z.string(), z.string()).nullish() })).nullish(),
  logs: z.object({ procedure_events: z.array(z.object({ error: z.object({ type: z.string(), message: z.string() }).nullish() })).nullish() }).nullish(),
});

export type SessionInput = { recorderId: string; startUrl: string; scenes: readonly unknown[]; /** The saved login to use, if any. */ loginId?: string | null };
/** `recordingUrl` stops working after about 12 hours: copy the film at once. */
export type SessionResult = { events: unknown; recordingUrl: string | null };

export type CodeRun = {
  codeId: string;
  inputs: Record<string, string>;
  /** The output to read back. */
  output: string;
  /** The saved login to use, if any. */
  loginId?: string | null;
  timeoutMs?: number;
};

/** Runs saved code once, in a browser of its own. `look` asks again how the session is. */
export async function runCode(run: CodeRun, o: Options): Promise<{ sessionId: string; output: string; look: () => Promise<unknown> }> {
  const begun = SessionSchema.parse(await post("/browser/sessions:run", {
    procedures: [{ procedure_id: run.codeId, input_params: run.inputs }],
    identity_ids: run.loginId ? [run.loginId] : [],
  }, o));
  const path = `/browser/sessions/${pathPart(begun.id)}`;
  const look = () => get(path, o);
  const ended = await until(look, (a) => { const s = SessionSchema.parse(a); return s.status === "active" ? undefined : s; }, run.timeoutMs ?? RUN_TIMEOUT_MS, `Atonom session ${begun.id} is still running`, o);
  const output = ended.outputs?.flatMap((x) => x.output_params?.[run.output] ?? [])[0];
  if (output === undefined) {
    const why = ended.logs?.procedure_events?.flatMap((e) => (e.error ? [`${e.error.type}: ${e.error.message.slice(0, 200)}`] : []))[0];
    throw new AtonomError(`Atonom session ${begun.id} did not finish: ${why ?? "no reason given"}`);
  }
  return { sessionId: begun.id, output, look };
}

/** Runs the recorder once. With no scenes it only looks at the site, and there is no film to wait for. */
export async function runRecorder(input: SessionInput, o: Options): Promise<SessionResult> {
  const inputs = { start_url: input.startUrl, scenes: JSON.stringify(input.scenes) };
  const { sessionId, output: events, look } = await runCode({ codeId: input.recorderId, inputs, output: "events", loginId: input.loginId }, o);
  if (input.scenes.length === 0) return { events: JSON.parse(events), recordingUrl: null };
  const recordingUrl = await until(look, (a) => SessionSchema.parse(a).recording_url ?? undefined, RECORDING_TIMEOUT_MS, `Atonom session ${sessionId} gave no recording`, o);
  return { events: JSON.parse(events), recordingUrl };
}

// ------------------------------------------------------------------ logins --

const LoginSchema = z.object({ id: z.string(), status: LoginStatusSchema });

export const readSiteLogin = async (id: string, o: Options): Promise<SiteLogin> => LoginSchema.parse(await get(`/browser/identities/${pathPart(id)}`, o));

/** Has Atonom try the login again. A first check can hang; asking again settled it in seconds. */
export const recheckSiteLogin = async (id: string, o: Options): Promise<void> => void (await post(`/browser/identities/${pathPart(id)}:revalidate`, {}, o));

/** Long enough for a normal check, and for one that hung and was started again. */
const LOGIN_TIMEOUT_MS = 3 * 60_000;
const LOGIN_LATE_MS = 60_000;

/** Waits until Atonom knows whether the login works. Still "pending" when it takes too long. */
export async function settledSiteLogin(id: string, o: Options & { timeoutMs?: number; lateMs?: number }): Promise<SiteLogin> {
  const begun = Date.now();
  let isAskedAgain = false;
  while (true) {
    const login = await readSiteLogin(id, o);
    const waited = Date.now() - begun;
    if (login.status !== "pending" || waited >= (o.timeoutMs ?? LOGIN_TIMEOUT_MS)) return login;
    if (!isAskedAgain && waited >= (o.lateMs ?? LOGIN_LATE_MS)) {
      isAskedAgain = true;
      await recheckSiteLogin(id, o);
    }
    await sleep(o.pollMs ?? POLL_MS);
  }
}

export async function deleteSiteLogin(id: string, o: Options): Promise<void> {
  try {
    await atonomCall(`/browser/identities/${pathPart(id)}`, { method: "DELETE" }, o);
  } catch (e: unknown) {
    // Already gone is what was asked for.
    if (!(e instanceof AtonomError && e.status === 404)) throw e;
  }
}
