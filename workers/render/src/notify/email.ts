import type { EmailMessage, Mailer } from "./types";

type Fetch = typeof fetch;

/** Resend's REST API. No SDK: it is one POST. */
export function resendMailer(opts: { apiKey: string; from: string }, fetchFn: Fetch = fetch): Mailer {
  return {
    async send(message: EmailMessage) {
      const res = await fetchFn("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: opts.from, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
      });
      if (!res.ok) {
        const detail = await res.json().then((j) => (j as { message?: string }).message, () => undefined);
        throw new Error(`Resend answered ${res.status}${detail ? `: ${detail}` : ""}`);
      }
    },
  };
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The "draft is ready" email. Plain and short: one line, one button. */
export function draftReadyEmail(args: { to: string; title: string; url: string; flagged: number }): EmailMessage {
  const note = args.flagged > 0 ? `${args.flagged} shot${args.flagged === 1 ? " is" : "s are"} flagged for a look.` : "It passed the automatic checks.";
  return {
    to: args.to,
    subject: `Your draft is ready: ${args.title}`,
    text: `Your draft "${args.title}" is ready.\n${note}\n\nOpen it: ${args.url}\n`,
    html: `<p>Your draft <strong>${escapeHtml(args.title)}</strong> is ready.</p><p>${note}</p><p><a href="${escapeHtml(args.url)}">Open it</a></p>`,
  };
}
