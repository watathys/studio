export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export type EmailMessage = { to: string; subject: string; text: string; html: string };
export type PushMessage = { title: string; body: string; url: string };

/** Sends email. Null when no provider is configured. */
export interface Mailer {
  send(message: EmailMessage): Promise<void>;
}

/** Sends web push. `gone` means the browser has unsubscribed: delete the subscription. */
export interface Pusher {
  send(target: PushTarget, message: PushMessage): Promise<"sent" | "gone">;
}

/** What notifying needs to know. Tests use a fake. */
export interface NotifyStore {
  loadProject(projectId: string): Promise<{ title: string; createdBy: string | null; brandItem?: { brandId: string; itemId: string } }>;
  emailOf(profileId: string): Promise<string | null>;
  subscriptionsOf(profileId: string): Promise<(PushTarget & { id: string })[]>;
  removeSubscription(id: string): Promise<void>;
}
