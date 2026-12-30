import { LoginStatusSchema } from "@lore/shared";
import { z } from "zod";
import { AtonomError, atonomCall, pathPart, type AtonomOptions } from "./atonom";

/**
 * Saves a demo login by signing in with it once, live. Atonom opens the site, says what it sees (a choice of doors, or
 * a form), and we answer. Handing it only an address and a password is not enough: on a site whose form opens from a
 * button it finds no form, does nothing, and still calls the login valid.
 */
type Options = AtonomOptions & { pollMs?: number; timeoutMs?: number };

const POLL_MS = 1500;
const TIMEOUT_MS = 100_000;
/** Doors and forms on the way in. A site that asks for more goes in circles. */
const MAX_QUESTIONS = 8;

const QuestionSchema = z.object({
  question_number: z.number(),
  kind: z.enum(["decision", "form", "needs_live_view", "authenticated"]),
  options: z.array(z.object({ index: z.number(), label: z.string(), fields: z.array(z.object({ name: z.string(), secret: z.boolean() })).nullish() })).nullish(),
  rejected: z.boolean(),
});
type Question = z.infer<typeof QuestionSchema>;
const DraftSchema = z.object({ id: z.string(), state: z.enum(["working", "awaiting_input", "needs_live_view", "authenticated"]), question: QuestionSchema.nullish() });
type Draft = z.infer<typeof DraftSchema>;
const SavedSchema = z.object({ identity: z.object({ id: z.string(), status: LoginStatusSchema }) });

export type NewLogin = { name: string; loginUrl: string; username: string; password: string };
export type SiteLogin = z.infer<typeof SavedSchema>["identity"];

/** `refused`: the site did not take it. `person`: it asks for a code or the like. `no_form`: we could not find where to sign in. */
export type SignInTrouble = "refused" | "person" | "no_form";
export class SignInError extends Error {
  constructor(readonly trouble: SignInTrouble) {
    super(`could not sign in: ${trouble}`);
    this.name = "SignInError";
  }
}

/** Doors that lead to another company's sign-in, or make a new account. */
const NOT_OURS = /google|apple|microsoft|github|facebook|linkedin|slack|sso|saml|passkey|magic|phone|sign ?-?up|register|create|get started|forgot|reset/i;
const BEST_DOORS = [/password/i, /e-?mail|user ?name/i, /(sign|log) ?-?in|already have/i] as const;
const NAME_FIELD = /e-?mail|user|login|account|identifier|^id$|^name$/i;
const CODE_FIELD = /code|otp|token|pin|2fa|mfa|verif/i;

/** The door to take: the one that names a password first, then an email, then any sign-in. */
export function doorFor({ options }: Pick<Question, "options">): number | null {
  const doors = (options ?? []).filter((o) => !NOT_OURS.test(o.label));
  const best = BEST_DOORS.flatMap((wanted) => doors.filter((d) => wanted.test(d.label)))[0];
  return best?.index ?? null;
}

/** The form we can fill in with a username and a password, and with what. Null when it asks for anything else. */
export function answersFor({ options }: Pick<Question, "options">, login: Pick<NewLogin, "username" | "password">): { index: number; values: Record<string, string> } | null {
  for (const { index, fields } of options ?? []) {
    const values = (fields ?? []).map(({ name, secret }): [string, string] | null => {
      if (CODE_FIELD.test(name)) return null;
      if (secret) return [name, login.password];
      return NAME_FIELD.test(name) ? [name, login.username] : null;
    });
    if (values.length > 0 && values.every((v) => v !== null)) return { index, values: Object.fromEntries(values) };
  }
  return null;
}

/** What to send back for one question. Throws when a username and password cannot answer it. */
function answerTo(question: Question, login: NewLogin): Record<string, unknown> {
  // The same question again means the site did not take what we sent.
  if (question.rejected) throw new SignInError("refused");
  const { question_number } = question;
  if (question.kind === "decision") {
    const option_index = doorFor(question);
    if (option_index === null) throw new SignInError("no_form");
    return { kind: "choose", question_number, option_index };
  }
  const form = question.kind === "form" ? answersFor(question, login) : null;
  if (!form) throw new SignInError("person");
  return { kind: "submit", question_number, option_index: form.index, values: form.values };
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Answers questions until the site has let us in. */
async function signIn(begun: Draft, login: NewLogin, path: string, o: Options): Promise<void> {
  const deadline = Date.now() + (o.timeoutMs ?? TIMEOUT_MS);
  let draft = begun;
  for (let asked = 0; draft.state !== "authenticated"; ) {
    if (Date.now() > deadline) throw new AtonomError("Atonom took too long to sign in");
    if (draft.state === "needs_live_view") throw new SignInError("person");
    if (draft.state === "awaiting_input" && draft.question) {
      if (++asked > MAX_QUESTIONS) throw new SignInError("no_form");
      const body = JSON.stringify(answerTo(draft.question, login));
      draft = DraftSchema.parse(await atonomCall(`${path}:resolve`, { method: "POST", body }, o));
      continue;
    }
    await sleep(o.pollMs ?? POLL_MS);
    draft = DraftSchema.parse(await atonomCall(path, { method: "GET" }, o));
  }
}

/** Signs in once and has Atonom keep the login. The password is in that one answer and nowhere else. */
export async function saveSiteLogin(login: NewLogin, o: Options): Promise<SiteLogin> {
  const start = JSON.stringify({ name: login.name.slice(0, 100), source: login.loginUrl });
  const begun = DraftSchema.parse(await atonomCall("/browser/identity-auth-sessions", { method: "POST", body: start }, o));
  const path = `/browser/identity-auth-sessions/${pathPart(begun.id)}`;
  try {
    await signIn(begun, login, path, o);
    return SavedSchema.parse(await atonomCall(`${path}:finalize`, { method: "POST", body: "{}" }, o)).identity;
  } catch (e: unknown) {
    // What went wrong is worth more than a draft that stays behind.
    await atonomCall(path, { method: "DELETE" }, o).catch(() => console.warn(`[logins] sign-in draft ${begun.id} was not discarded`));
    throw e;
  }
}
