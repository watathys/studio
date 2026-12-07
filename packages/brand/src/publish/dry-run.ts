import { createHash } from "node:crypto";
import { DRY_RUN_PREFIX, type AccountIdentity, type PublishAdapter, type PublishRequest, type PublishResult } from "./adapter";

/**
 * Does everything except post. Used until PUBLISH_ADAPTER=instagram is set, so the whole flow (render, schedule, "post",
 * report) can be tried without touching an account. Its posts have ids starting `dryrun_` and report no views.
 */
export class DryRunAdapter implements PublishAdapter {
  readonly name = "dry-run";

  async publish(req: PublishRequest): Promise<PublishResult> {
    const id = createHash("sha256").update(req.idempotencyKey).digest("hex").slice(0, 16);
    return { externalId: `${DRY_RUN_PREFIX}${id}` };
  }

  async fetchPostMetrics() {
    return { views: 0, likes: 0, comments: 0, shares: 0, saves: 0 };
  }

  async fetchAccountStats() {
    return { followers: 0 };
  }

  async verifyAccount(accessToken: string): Promise<AccountIdentity> {
    if (!accessToken.trim()) throw new Error("empty token");
    return { externalId: "dryrun-account", handle: "dry-run", followers: 0 };
  }
}
