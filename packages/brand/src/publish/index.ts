import type { Platform } from "@lore/shared";
import type { PublishAdapter } from "./adapter";
import { DryRunAdapter } from "./dry-run";
import { InstagramGraphAdapter } from "./instagram";
import { TikTokAdapter } from "./tiktok";
import { YouTubeAdapter } from "./youtube";

export * from "./adapter";
export * from "./oauth";
export { DryRunAdapter } from "./dry-run";
export { InstagramGraphAdapter, type InstagramOptions } from "./instagram";
export { TikTokAdapter, type CreatorInfo } from "./tiktok";
export { YouTubeAdapter } from "./youtube";

export type AdapterFor = (platform: Platform) => PublishAdapter;

/** The real thing: talks to the platform. */
export function liveAdapter(platform: Platform, env: { INSTAGRAM_API_VERSION: string }): PublishAdapter {
  if (platform === "tiktok") return new TikTokAdapter();
  if (platform === "youtube") return new YouTubeAdapter();
  return new InstagramGraphAdapter({ version: env.INSTAGRAM_API_VERSION });
}

/** The adapters the environment asks for. Anything but `live` is the dry run: posting for real is always opt-in. */
export function publishAdapters(env: { PUBLISH_ADAPTER: "dry-run" | "live"; INSTAGRAM_API_VERSION: string }): AdapterFor {
  if (env.PUBLISH_ADAPTER === "live") return (platform) => liveAdapter(platform, env);
  const dryRun = new DryRunAdapter();
  return () => dryRun;
}
export * from "./oauth-state";
