import { describe, expect, it } from "vitest";
import { answersFor, doorFor, saveSiteLogin } from "../clients/atonom-sign-in";

const LOGIN = { name: "Notes", loginUrl: "https://notes.test/", username: "demo", password: "not-a-real-one" };
const START = "POST /identity-auth-sessions";
const LOOK = "GET /identity-auth-sessions/A-1";
const ANSWER = "POST /identity-auth-sessions/A-1:resolve";
const KEEP = "POST /identity-auth-sessions/A-1:finalize";
const DROP = "DELETE /identity-auth-sessions/A-1";

function atonom(answers: Record<string, { status?: number; body?: unknown }[]>) {
  const requests: { route: string; body: unknown }[] = [];
  const fetchImpl = (async (url: string | URL, init: RequestInit = {}) => {
    const route = `${init.method} ${String(url).replace("https://api.atonom.ai/beta/browser", "")}`;
    requests.push({ route, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const queue = answers[route];
    if (!queue) throw new Error(`unexpected ${route}`);
    const a = queue.length > 1 ? queue.shift()! : queue[0]!;
    return a.status === 204 ? new Response(null, { status: 204 }) : Response.json(a.body, { status: a.status ?? 200 });
  }) as typeof fetch;
  return { o: { apiKey: "k", fetchImpl, pollMs: 0 }, requests, routes: () => requests.map((r) => r.route) };
}
const field = (name: string, secret = false) => ({ name, secret });
const option = (index: number, label: string, ...fields: object[]) => ({ index, label, automatable: true, fields });
const asks = (question_number: number, kind: string, options: object[], rejected = false) => ({ body: { id: "A-1", state: "awaiting_input", question: { question_number, kind, options, rejected } } });
const is = (state: string) => ({ body: { id: "A-1", state, question: null } });
const DOORS = asks(1, "decision", [option(0, "Sign in wall"), option(1, "I already have an account")]);
const FORM = asks(2, "form", [option(0, "", field("email"), field("password", true))]);
const SAVED = { body: { identity: { id: "L-1", status: "validated" }, non_automatable_reasons: [] } };

describe("saving a demo login", () => {
  it("goes through the sign-in button to the form, signs in, and has the login kept", async () => {
    const { o, requests, routes } = atonom({ [START]: [DOORS], [ANSWER]: [FORM, is("working")], [LOOK]: [is("working"), is("authenticated")], [KEEP]: [SAVED] });
    expect(await saveSiteLogin(LOGIN, o)).toEqual({ id: "L-1", status: "validated" });
    const said = requests.filter((r) => r.route === ANSWER).map((r) => r.body);
    expect(said).toEqual([
      { kind: "choose", question_number: 1, option_index: 0 },
      { kind: "submit", question_number: 2, option_index: 0, values: { email: "demo", password: LOGIN.password } },
    ]);
    expect(routes()).not.toContain(DROP);
    expect(requests.filter((r) => JSON.stringify(r.body ?? "").includes(LOGIN.password))).toHaveLength(1);
  });

  it("signs in when the site asks for the email first and the password after", async () => {
    const { o } = atonom({ [START]: [asks(1, "form", [option(0, "", field("email"))])], [ANSWER]: [asks(2, "form", [option(0, "", field("password", true))]), is("authenticated")], [KEEP]: [SAVED] });
    expect((await saveSiteLogin(LOGIN, o)).id).toBe("L-1");
  });

  it.each([
    ["the site refuses the password", { [START]: [FORM], [ANSWER]: [asks(3, "form", [option(0, "", field("email"), field("password", true))], true)] }, "refused"],
    ["the site asks for a code", { [START]: [FORM], [ANSWER]: [asks(3, "form", [option(0, "", field("code"))])] }, "person"],
    ["a person has to take over", { [START]: [is("needs_live_view")] }, "person"],
    ["there is only another company's sign-in", { [START]: [asks(1, "decision", [option(0, "Continue with Google"), option(1, "Create account")])] }, "no_form"],
    ["it goes in circles", { [START]: [DOORS], [ANSWER]: [DOORS] }, "no_form"],
  ])("keeps nothing when %s", async (_what, answers, trouble) => {
    const { o, routes } = atonom({ ...answers, [DROP]: [{ status: 204 }] });
    await expect(saveSiteLogin(LOGIN, o)).rejects.toMatchObject({ name: "SignInError", trouble });
    expect(routes().at(-1)).toBe(DROP);
  });

  it("never repeats the password in an error, also when the draft cannot be dropped", async () => {
    const { o } = atonom({ [START]: [FORM], [ANSWER]: [{ status: 422, body: { detail: LOGIN.password } }], [DROP]: [{ status: 500, body: {} }] });
    await expect(saveSiteLogin(LOGIN, o)).rejects.toThrow(/^Atonom answered 422$/);
  });

  it("gives up when it takes too long", async () => {
    const { o } = atonom({ [START]: [is("working")], [LOOK]: [is("working")], [DROP]: [{ status: 204 }] });
    await expect(saveSiteLogin(LOGIN, { ...o, timeoutMs: -1 })).rejects.toThrow(/too long/);
  });
});

describe("what we answer", () => {
  it.each([
    [["Sign up", "Log in"], 1],
    [["Continue with Google", "Sign in", "Use a password"], 2],
    [["Sign in with Apple", "Create account"], null],
  ])("%j", (labels, want) => expect(doorFor({ options: labels.map((l, i) => option(i, l)) as never })).toBe(want));

  it("never types into a field it does not know", () => {
    expect(answersFor({ options: [option(0, "", field("email"), field("company"))] as never }, LOGIN)).toBeNull();
    expect(answersFor({ options: [option(0, "", field("otp_code", true))] as never }, LOGIN)).toBeNull();
    expect(answersFor({ options: [] }, LOGIN)).toBeNull();
  });
});
