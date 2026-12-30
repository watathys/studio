import type { AdapterFor } from "../publish";
import { isDryRunId, PublishError } from "../publish/adapter";
import type { MetricsStore } from "./store";

/** Posts younger than this are still collecting views, so their numbers are asked for every day. */
export const SYNC_WINDOW_DAYS = 70;

export type MetricsSummary = { posts: number; accounts: number; errors: { target: string; error: string }[] };

/**
 * Once a day: asks the platforms for every recent post's lifetime numbers and each account's followers, and stores a
 * snapshot dated today. The report works out what a month gained from the difference between snapshots.
 * One post or account failing does not stop the rest; an expired sign-in marks the account so the page can say so.
 */
export async function syncMetrics(deps: { store: MetricsStore; adapterFor: AdapterFor; now?: () => Date }): Promise<MetricsSummary> {
  const { store, adapterFor } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const date = now.toISOString().slice(0, 10);
  const summary: MetricsSummary = { posts: 0, accounts: 0, errors: [] };
  const fail = (target: string, e: unknown) => summary.errors.push({ target, error: e instanceof Error ? e.message : String(e) });
  const accounts = new Map<string, Awaited<ReturnType<MetricsStore["loadAccount"]>>>();
  const account = async (id: string) => {
    if (!accounts.has(id)) accounts.set(id, await store.loadAccount(id));
    return accounts.get(id)!;
  };
  const expired = new Set<string>();

  for (const post of await store.listPostsToSync(new Date(now.getTime() - SYNC_WINDOW_DAYS * 86_400_000))) {
    if (isDryRunId(post.externalId) || expired.has(post.accountId)) continue;
    try {
      const acc = await account(post.accountId);
      if (!acc) continue;
      await store.saveMetrics(post.postId, date, await adapterFor(acc.platform).fetchPostMetrics(acc, post.externalId));
      summary.posts++;
    } catch (e) {
      if (e instanceof PublishError && e.needsReconnect) {
        expired.add(post.accountId);
        await store.expireAccount(post.accountId);
      }
      fail(post.postId, e);
    }
  }

  for (const accountId of await store.listAccounts()) {
    if (expired.has(accountId)) continue;
    try {
      const acc = await account(accountId);
      if (!acc || acc.externalId === "dryrun-account") continue;
      await store.saveFollowers(accountId, date, (await adapterFor(acc.platform).fetchAccountStats(acc)).followers);
      summary.accounts++;
    } catch (e) {
      if (e instanceof PublishError && e.needsReconnect) await store.expireAccount(accountId);
      fail(accountId, e);
    }
  }
  return summary;
}
