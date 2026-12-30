import type { Platform, PostOptions } from "@lore/shared";

/** The account a video is posted to, with the token to act as it. The token never leaves server code. */
export type PublishAccount = {
  /** Our `social_accounts.id`. */
  id: string;
  platform: Platform;
  /** The platform's id for the account. */
  externalId: string;
  handle: string;
  accessToken: string;
};

export type PublishRequest = {
  account: PublishAccount;
  /** A public (signed) link to the video. The platform downloads it from there, or we send it the bytes. */
  videoUrl: string;
  title: string;
  /** The words under the post. Empty for videos made since captions were dropped. */
  caption: string;
  /** Post as a trial reel: shown to people who do not follow the account yet. */
  trial: boolean;
  /** What the founder decided for this post. */
  options: PostOptions;
  /** The same key for every attempt at the same post. */
  idempotencyKey: string;
  /** What a failed attempt gave back; continues that attempt instead of starting a second post. */
  resumeToken?: string;
  /** Remembers how far this attempt is, so a run that dies in the middle is carried on and not started over. */
  saveProgress?: (resumeToken: string) => Promise<void>;
};

export type PublishResult = { externalId: string; permalink?: string };

export type PostMetrics = { views: number; likes: number; comments: number; shares: number; saves: number };

export type AccountStats = { followers: number };

export type AccountIdentity = { externalId: string; handle: string; followers: number };

export class PublishError extends Error {
  override name = "PublishError";
  readonly retryable: boolean;
  /** Where the next attempt picks up (a half-made post), so retrying never makes a second one. */
  readonly resumeToken?: string;
  /** The platform may have posted it anyway. Check before trying again. */
  readonly ambiguous: boolean;
  /** The sign-in is no longer valid: the founder has to connect the account again. */
  readonly needsReconnect: boolean;

  constructor(
    message: string,
    opts: { retryable?: boolean; resumeToken?: string; ambiguous?: boolean; needsReconnect?: boolean } = {},
  ) {
    super(message);
    this.retryable = opts.retryable ?? false;
    this.resumeToken = opts.resumeToken;
    this.ambiguous = opts.ambiguous ?? false;
    this.needsReconnect = opts.needsReconnect ?? false;
  }
}

/** Everything the app needs from a social platform. */
export interface PublishAdapter {
  readonly name: string;
  publish(req: PublishRequest): Promise<PublishResult>;
  fetchPostMetrics(account: PublishAccount, externalId: string): Promise<PostMetrics>;
  fetchAccountStats(account: PublishAccount): Promise<AccountStats>;
  /** Checks a token and says whose it is. Used when a founder connects an account. */
  verifyAccount(accessToken: string): Promise<AccountIdentity>;
}

export const DRY_RUN_PREFIX = "dryrun_";
/** A post made by the dry-run adapter: nothing was published. */
export const isDryRunId = (externalId: string): boolean => externalId.startsWith(DRY_RUN_PREFIX);
