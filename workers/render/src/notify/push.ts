import * as webPushModule from "web-push";
// web-push is a CommonJS package. Depending on the loader (Node, tsx, vitest, esbuild) its API is on the namespace
// or on `default`; a static import keeps it visible to the Trigger.dev bundler.
const webpush = ((webPushModule as unknown as { default?: typeof webPushModule }).default ?? webPushModule) as typeof webPushModule;
import type { PushMessage, PushTarget, Pusher } from "./types";

/** Web push with VAPID keys (`npx web-push generate-vapid-keys`). Browsers that unsubscribed answer 404 or 410. */
export function webPusher(opts: { publicKey: string; privateKey: string; subject: string }): Pusher {
  webpush.setVapidDetails(opts.subject, opts.publicKey, opts.privateKey);
  return {
    async send(target: PushTarget, message: PushMessage) {
      try {
        await webpush.sendNotification(
          { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
          JSON.stringify(message),
          { TTL: 24 * 3600, urgency: "normal" },
        );
        return "sent";
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) return "gone";
        throw e;
      }
    },
  };
}
