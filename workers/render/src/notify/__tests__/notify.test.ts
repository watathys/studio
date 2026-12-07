import { describe, expect, it, vi } from "vitest";
import { draftReadyEmail, resendMailer } from "../email";
import { notifyDraftReady } from "../notify";
import type { EmailMessage, Mailer, NotifyStore, PushMessage, Pusher } from "../types";

const store = (over: Partial<NotifyStore> = {}): NotifyStore & { removed: string[] } => {
  const removed: string[] = [];
  return {
    removed,
    loadProject: async () => ({ title: "Why 3 a.m. dinner?", createdBy: "u1" }),
    emailOf: async () => "ana@example.com",
    subscriptionsOf: async () => [
      { id: "s1", endpoint: "https://push/1", p256dh: "k", auth: "a" },
      { id: "s2", endpoint: "https://push/2", p256dh: "k", auth: "a" },
    ],
    removeSubscription: async (id) => void removed.push(id),
    ...over,
  };
};
const mailer = () => {
  const sent: EmailMessage[] = [];
  return { sent, send: async (m: EmailMessage) => void sent.push(m) } satisfies Mailer & { sent: EmailMessage[] };
};
const pusher = (answer: (endpoint: string) => "sent" | "gone" | Error = () => "sent") => {
  const sent: { endpoint: string; message: PushMessage }[] = [];
  const p: Pusher & { sent: typeof sent } = {
    sent,
    async send(t, message) {
      const a = answer(t.endpoint);
      if (a instanceof Error) throw a;
      sent.push({ endpoint: t.endpoint, message });
      return a;
    },
  };
  return p;
};

describe("notifyDraftReady", () => {
  it("sends the email and a push to every subscribed browser", async () => {
    const m = mailer();
    const p = pusher();
    const r = await notifyDraftReady("proj-1", { flagged: 0 }, { store: store(), mailer: m, pusher: p, appUrl: "https://lore.studio/" });
    expect(r).toMatchObject({ email: "sent", push: { sent: 2, removed: 0, failed: 0 } });
    expect(m.sent[0]).toMatchObject({ to: "ana@example.com", subject: "Your draft is ready: Why 3 a.m. dinner?" });
    expect(m.sent[0]!.text).toContain("https://lore.studio/app/projects/proj-1");
    expect(p.sent).toHaveLength(2);
    expect(p.sent[0]!.message.url).toBe("https://lore.studio/app/projects/proj-1");
  });

  it("skips a channel that is not set up, and says so", async () => {
    const r = await notifyDraftReady("p", { flagged: 0 }, { store: store(), mailer: null, pusher: null, appUrl: "https://x.test" });
    expect(r.email).toBe("skipped");
    expect(r.push).toEqual({ sent: 0, removed: 0, failed: 0 });
    expect(r.notes.join(" ")).toContain("RESEND_API_KEY");
    expect(r.notes.join(" ")).toContain("VAPID");
  });

  it("removes subscriptions the browser has dropped", async () => {
    const s = store();
    const r = await notifyDraftReady("p", { flagged: 0 }, { store: s, mailer: null, pusher: pusher((e) => (e.endsWith("/1") ? "gone" : "sent")), appUrl: "https://x.test" });
    expect(r.push).toEqual({ sent: 1, removed: 1, failed: 0 });
    expect(s.removed).toEqual(["s1"]);
  });

  it("one failing channel does not stop the other", async () => {
    const failing: Mailer = { send: async () => { throw new Error("Resend answered 403: domain not verified"); } };
    const p = pusher();
    const r = await notifyDraftReady("p", { flagged: 2 }, { store: store(), mailer: failing, pusher: p, appUrl: "https://x.test" });
    expect(r.email).toBe("failed");
    expect(r.notes.join(" ")).toContain("domain not verified");
    expect(r.push.sent).toBe(2);
    expect(p.sent[0]!.message.body).toContain("2 shot(s) flagged");
  });

  it("a push that throws is counted, not fatal", async () => {
    const r = await notifyDraftReady("p", { flagged: 0 }, { store: store(), mailer: null, pusher: pusher((e) => (e.endsWith("/2") ? new Error("boom") : "sent")), appUrl: "https://x.test" });
    expect(r.push).toEqual({ sent: 1, removed: 0, failed: 1 });
  });

  it("does nothing for a project nobody owns", async () => {
    const m = mailer();
    const r = await notifyDraftReady("p", { flagged: 0 }, { store: store({ loadProject: async () => ({ title: "t", createdBy: null }) }), mailer: m, pusher: null, appUrl: undefined });
    expect(m.sent).toEqual([]);
    expect(r.notes[0]).toContain("no owner");
  });
});

describe("email", () => {
  it("escapes the title in the html and counts flagged shots in words", () => {
    const e = draftReadyEmail({ to: "a@b.c", title: `<b>"Hi"</b>`, url: "https://x/y?a=1&b=2", flagged: 1 });
    expect(e.html).not.toContain("<b>");
    expect(e.html).toContain("&#38;");
    expect(e.text).toContain("1 shot is flagged");
  });

  it("resendMailer posts to the Resend API with the key", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ id: "1" }), { status: 200 }));
    await resendMailer({ apiKey: "re_key", from: "Lore <hi@lore.studio>" }, f as never).send({ to: "a@b.c", subject: "s", text: "t", html: "<p>t</p>" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_key");
    expect(JSON.parse(init.body as string)).toMatchObject({ from: "Lore <hi@lore.studio>", to: ["a@b.c"], subject: "s" });
  });

  it("resendMailer reports Resend's own message on failure", async () => {
    const f = async () => new Response(JSON.stringify({ message: "The domain is not verified" }), { status: 403 });
    await expect(resendMailer({ apiKey: "k", from: "f" }, f as never).send({ to: "a@b.c", subject: "s", text: "t", html: "t" })).rejects.toThrow("403: The domain is not verified");
  });
});
