import { DryRunAdapter } from "./dry-run";
import { InstagramGraphAdapter } from "./instagram";
import type { PublishAdapter } from "./adapter";

export * from "./adapter";
export { DryRunAdapter } from "./dry-run";
export { InstagramGraphAdapter, type InstagramOptions } from "./instagram";

/** The adapter the environment asks for. Anything but `instagram` is the dry run: posting for real is always opt-in. */
export function createPublishAdapter(env: { PUBLISH_ADAPTER: "dry-run" | "instagram"; INSTAGRAM_API_VERSION: string }): PublishAdapter {
  return env.PUBLISH_ADAPTER === "instagram" ? new InstagramGraphAdapter({ version: env.INSTAGRAM_API_VERSION }) : new DryRunAdapter();
}
