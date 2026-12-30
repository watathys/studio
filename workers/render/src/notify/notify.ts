import { getNotifyEnv, type NotifyEnv } from "@lore/shared/env";
import { draftReadyEmail, resendMailer } from "./email";
import { webPusher } from "./push";
import type { Mailer, NotifyStore, Pusher } from "./types";

export type NotifyResult = {
  email: "sent" | "skipped" | "failed";
  push: { sent: number; removed: number; failed: number };
  /** Why a channel was skipped or failed, in words. */
  notes: string[];
};

export type NotifyDeps = {
  store: NotifyStore;
  /** Null when Resend is not set up. */
  mailer: Mailer | null;
  /** Null when VAPID keys are not set up. */
  pusher: Pusher | null;
  /** Base URL of the web app, for the link. */
  appUrl: string | undefined;
};

/** Mailer and pusher from the environment; a channel whose keys are missing is null (and skipped, not an error). */
export function channelsFromEnv(env: NotifyEnv = getNotifyEnv()): Pick<NotifyDeps, "mailer" | "pusher" | "appUrl"> {
  return {
    mailer: env.RESEND_API_KEY && env.RESEND_FROM ? resendMailer({ apiKey: env.RESEND_API_KEY, from: env.RESEND_FROM }) : null,
    pusher:
      env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT
        ? webPusher({ publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT })
        : null,
    appUrl: env.APP_URL,
  };
}

/**
 * Tells whoever made the project that the draft is ready: an email (Resend) and a push on every browser they
 * allowed notifications in. A channel that is not set up is skipped; one that fails never stops the other.
 */
export async function notifyDraftReady(projectId: string, opts: { flagged: number }, deps: NotifyDeps): Promise<NotifyResult> {
  const result: NotifyResult = { email: "skipped", push: { sent: 0, removed: 0, failed: 0 }, notes: [] };
  const project = await deps.store.loadProject(projectId);
  if (!project.createdBy) {
    result.notes.push("the project has no owner to tell");
    return result;
  }
  const path = project.brandItem ? `/app/brands/${project.brandItem.brandId}/review?video=${project.brandItem.itemId}` : `/app/projects/${projectId}`;
  const url = `${(deps.appUrl ?? "").replace(/\/$/, "")}${path}`;
  if (!deps.appUrl) result.notes.push("APP_URL is not set, so the link is relative");

  if (!deps.mailer) result.notes.push("email skipped: RESEND_API_KEY / RESEND_FROM not set");
  else {
    try {
      const to = await deps.store.emailOf(project.createdBy);
      if (!to) result.notes.push("email skipped: the owner has no email address");
      else {
        await deps.mailer.send(draftReadyEmail({ to, title: project.title, url, flagged: opts.flagged }));
        result.email = "sent";
      }
    } catch (e) {
      result.email = "failed";
      result.notes.push(`email failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (!deps.pusher) result.notes.push("push skipped: VAPID keys not set");
  else {
    const body = opts.flagged > 0 ? `Draft ready, ${opts.flagged} shot(s) flagged for a look.` : "Draft ready.";
    for (const sub of await deps.store.subscriptionsOf(project.createdBy)) {
      try {
        const outcome = await deps.pusher.send(sub, { title: project.title, body, url });
        if (outcome === "gone") {
          await deps.store.removeSubscription(sub.id);
          result.push.removed++;
        } else result.push.sent++;
      } catch (e) {
        result.push.failed++;
        result.notes.push(`push failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  return result;
}
