import { z } from "zod";

/**
 * Single place where process.env is read and validated.
 *
 * Secrets are server-side only. Only the variables in `publicEnvSchema` may
 * reach the browser. Callers parse just the group they need, so the web app
 * can boot with only Supabase configured while later features (Stripe,
 * Trigger.dev, AI) stay strictly validated when they are used.
 */

type EnvSource = Record<string, string | undefined>;

const required = z.string().trim().min(1, "is required");

/** `FOO=` in a dotenv file arrives as "" - treat that as unset. */
const optionalUrl = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.url().optional(),
);

/** `FOO=` in a dotenv file arrives as "" - treat that as unset. */
const optionalText = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().trim().min(1).optional(),
);

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: optionalText,
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: required,
  NEXT_PUBLIC_DEMO_VIDEO_URL: optionalUrl,
});

export const supabaseServerEnvSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_ANON_KEY: required,
  SUPABASE_SERVICE_ROLE_KEY: required,
});

export const anthropicEnvSchema = z.object({
  ANTHROPIC_API_KEY: required,
});

export const elevenLabsEnvSchema = z.object({
  ELEVENLABS_API_KEY: required,
});

/**
 * Notifications. Both channels are optional: with no Resend key no email is sent, with no VAPID keys no push.
 * Make VAPID keys with `npx web-push generate-vapid-keys`.
 */
export const notifyEnvSchema = z.object({
  /** Where the app lives, for links in emails. */
  APP_URL: optionalUrl,
  RESEND_API_KEY: optionalText,
  /** `Lore Studio <hello@your-domain.com>`: a sender Resend has verified. */
  RESEND_FROM: optionalText,
  VAPID_PUBLIC_KEY: optionalText,
  VAPID_PRIVATE_KEY: optionalText,
  /** `mailto:you@your-domain.com` */
  VAPID_SUBJECT: optionalText,
});

const intText = (min: number, max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.coerce.number().int().min(min).max(max).optional());

/** The render worker's own settings. Command line flags win over these. */
export const renderWorkerEnvSchema = z.object({
  /** Name in `jobs.locked_by`. Default: hostname + pid. */
  RENDER_WORKER_ID: optionalText,
  /** Jobs run at the same time in this process. Default 2. */
  RENDER_JOBS: intText(1, 16),
  /** Browser tabs per shot clip (Remotion concurrency). Default: half the CPU cores. */
  RENDER_CONCURRENCY: intText(1, 64),
  /** Style kinds this worker takes: `3d`, `2d`, or `2d,3d` (default). A GPU worker sets `3d`. */
  RENDER_STYLE_KINDS: optionalText,
  /** Chrome GL backend: angle (Mac, default), swangle (Docker, no GPU), angle-egl or egl (GPU). */
  RENDER_GL: z.enum(["angle", "swangle", "angle-egl", "egl", "vulkan", "swiftshader"]).optional().or(z.literal("").transform(() => undefined)),
  /** Stop after this many seconds with nothing to do (for Modal and other pay-per-second hosts). 0 = never. */
  RENDER_EXIT_WHEN_IDLE_S: intText(0, 86_400),
  /** Seconds between asking for a job. Default 3. */
  RENDER_POLL_S: intText(1, 300),
  /** Use this Chrome instead of Remotion's own headless shell, e.g. "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome". */
  RENDER_CHROME_PATH: optionalText,
  /** Where this worker keeps copies of shot clips. Safe to delete. Default: the system temp folder. */
  RENDER_CACHE_DIR: optionalText,
  /** The most disk (GB) the clip copies may use; the least recently used go first. Default 20. */
  RENDER_CACHE_GB: intText(1, 10_000),
  /** Where films are built (workers/render/src/film). Default: ~/.lore-films. */
  FILM_DIR: optionalText,
  /** Claude Code, which builds the films. Default: `claude` on the PATH, else the copy inside the Claude app. */
  FILM_CLAUDE_PATH: optionalText,
  /** How films are made: "sonnet" (the default) builds and checks in one go; "opus" is the careful way, with a second Claude who looks at it. */
  FILM_WAY: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["sonnet", "opus"]).optional()),
  /** Another model than the one that goes with FILM_WAY. */
  FILM_MODEL: optionalText,
  /** Build with this API key. Default: whoever is signed in to Claude Code on this computer. */
  FILM_ANTHROPIC_API_KEY: optionalText,
  /** Another Claude Code login than the usual one: the folder its settings live in. */
  FILM_CLAUDE_CONFIG_DIR: optionalText,
});

/** The writers' room in Atonom that researches and writes scripts. */
export const atonomEnvSchema = z.object({
  ATONOM_API_KEY: required,
});

export const aiEnvSchema = anthropicEnvSchema.extend(elevenLabsEnvSchema.shape);

export const stripeEnvSchema = z.object({
  STRIPE_SECRET_KEY: required,
  STRIPE_WEBHOOK_SECRET: required,
  STRIPE_PUBLISHABLE_KEY: required,
});

/** Stripe Connect work that only needs the secret key: onboarding links, transfers (also used by the payout task). */
export const stripeSecretEnvSchema = stripeEnvSchema.pick({ STRIPE_SECRET_KEY: true });
/** The webhook endpoint also verifies Stripe's signature. */
export const stripeWebhookEnvSchema = stripeEnvSchema.pick({ STRIPE_SECRET_KEY: true, STRIPE_WEBHOOK_SECRET: true });
/** Where the app lives: Stripe sends creators back here after onboarding. */
export const appUrlEnvSchema = z.object({ APP_URL: z.url("must be the full address, like https://lore.studio") });

/** What one credit is worth to the platform, in cents. Creator earnings are a share of this. No default: it is a pricing decision. */
export const creditValueEnvSchema = z.object({
  CREDIT_VALUE_CENTS: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.coerce.number().int().min(1).max(100_000),
  ),
});

/**
 * The style checker (workers/style-checks). It runs creator code, so by default every build and render happens in a
 * Docker container with no network. `none` runs it on this machine and is for local development only.
 */
export const styleChecksEnvSchema = z.object({
  STYLE_CHECKS_WORKER_ID: optionalText,
  STYLE_SANDBOX: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["docker", "none"]).default("docker")),
  /** Docker image with the SDK, Node and Chrome: `docker build -f workers/style-checks/Dockerfile.sandbox -t lore-style-sandbox .` */
  STYLE_SANDBOX_IMAGE: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().min(1).default("lore-style-sandbox")),
  /** Docker --memory, e.g. 4g. */
  STYLE_SANDBOX_MEMORY: z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(/^\d+[mg]$/).default("4g")),
  STYLE_SANDBOX_CPUS: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().min(0.5).max(32).default(2)),
  /** Seconds before a check is killed. */
  STYLE_SANDBOX_TIMEOUT_S: intText(60, 3600),
  /** Allow `STYLE_SANDBOX=none` when NODE_ENV=production. Never set this on a machine with secrets on it. */
  STYLE_SANDBOX_ALLOW_UNSAFE: optionalText,
  /** Chrome for the `none` sandbox, e.g. "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome". */
  RENDER_CHROME_PATH: optionalText,
});

/**
 * The GitHub App founders install to let us read a repository (read-only: contents and metadata).
 * `GITHUB_APP_PRIVATE_KEY` is the PEM from the app's settings page; a one-line copy with `\\n` in place of line breaks also works.
 */
export const githubAppEnvSchema = z.object({
  GITHUB_APP_ID: required,
  GITHUB_APP_PRIVATE_KEY: required.transform((v) => v.replace(/\\n/g, "\n")),
  /** For the "sign in with GitHub" step that proves the installation belongs to the person connecting it. */
  GITHUB_APP_CLIENT_ID: required,
  GITHUB_APP_CLIENT_SECRET: required,
  /** The app's name in its URL: github.com/apps/<slug>. */
  GITHUB_APP_SLUG: required,
  /** Signs the `state` that travels through GitHub and back. At least 32 characters; `openssl rand -hex 32`. */
  GITHUB_STATE_SECRET: z.string().min(32, "must be at least 32 characters"),
});

/**
 * How finished videos get posted. `dry-run` (the default) does everything except post: it makes a fake post id so the
 * whole flow can be tried. Posting for real needs `PUBLISH_ADAPTER=live` and a connected account.
 */
export const publishEnvSchema = z.object({
  PUBLISH_ADAPTER: z.preprocess((v) => (v === "" ? undefined : v === "instagram" ? "live" : v), z.enum(["dry-run", "live"]).default("dry-run")),
  /** Graph API version for Instagram calls. */
  INSTAGRAM_API_VERSION: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.string().regex(/^v\d+\.\d+$/, "like v26.0").default("v26.0"),
  ),
});

/** Where the script team may look for popular short videos and what people say. Each is optional: it uses the ones that are there. */
export const lookUpEnvSchema = z.object({
  YOUTUBE_API_KEY: optionalText,
  /** The id of our own Instagram professional account, and a Facebook sign-in for it. Both or neither. */
  INSTAGRAM_LOOKUP_USER_ID: optionalText,
  INSTAGRAM_LOOKUP_TOKEN: optionalText,
  INSTAGRAM_API_VERSION: publishEnvSchema.shape.INSTAGRAM_API_VERSION,
  X_BEARER_TOKEN: optionalText,
});

/**
 * Our app's own id and secret with each platform, from its developer site. A platform without both is simply not
 * offered yet.
 */
export const socialEnvSchema = z.object({
  INSTAGRAM_APP_ID: optionalText,
  INSTAGRAM_APP_SECRET: optionalText,
  TIKTOK_CLIENT_KEY: optionalText,
  TIKTOK_CLIENT_SECRET: optionalText,
  YOUTUBE_CLIENT_ID: optionalText,
  YOUTUBE_CLIENT_SECRET: optionalText,
});

export const triggerEnvSchema = z.object({
  TRIGGER_PROJECT_REF: required,
  TRIGGER_SECRET_KEY: required,
});

export const serverEnvSchema = supabaseServerEnvSchema
  .extend(aiEnvSchema.shape)
  .extend(stripeEnvSchema.shape)
  .extend(triggerEnvSchema.shape);

export type NotifyEnv = z.infer<typeof notifyEnvSchema>;
export type RenderWorkerEnv = z.infer<typeof renderWorkerEnvSchema>;
export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type SupabaseServerEnv = z.infer<typeof supabaseServerEnvSchema>;
export type AiEnv = z.infer<typeof aiEnvSchema>;
export type StripeEnv = z.infer<typeof stripeEnvSchema>;
export type StripeSecretEnv = z.infer<typeof stripeSecretEnvSchema>;
export type StripeWebhookEnv = z.infer<typeof stripeWebhookEnvSchema>;
export type AppUrlEnv = z.infer<typeof appUrlEnvSchema>;
export type CreditValueEnv = z.infer<typeof creditValueEnvSchema>;
export type StyleChecksEnv = z.infer<typeof styleChecksEnvSchema>;
export type GithubAppEnv = z.infer<typeof githubAppEnvSchema>;
export type PublishEnv = z.infer<typeof publishEnvSchema>;
export type SocialEnv = z.infer<typeof socialEnvSchema>;
export type TriggerEnv = z.infer<typeof triggerEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

/** Throws listing variable NAMES and problems only, never values. */
function parseEnv<T extends z.ZodType>(
  schema: T,
  source: EnvSource,
  label: string,
): z.infer<T> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues
    .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  throw new Error(
    `Invalid ${label} environment variables:\n${problems}\nSee .env.example.`,
  );
}

/**
 * Browser-safe. Property accesses must stay literal so Next.js can inline them
 * into the client bundle.
 */
export function getPublicEnv(): PublicEnv {
  return parseEnv(
    publicEnvSchema,
    {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      NEXT_PUBLIC_DEMO_VIDEO_URL: process.env.NEXT_PUBLIC_DEMO_VIDEO_URL,
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    },
    "public",
  );
}

export function getSupabaseServerEnv(source: EnvSource = process.env): SupabaseServerEnv {
  return parseEnv(supabaseServerEnvSchema, source, "Supabase");
}

/** Script and hook generation only needs Anthropic. */
export function getAnthropicEnv(source: EnvSource = process.env): z.infer<typeof anthropicEnvSchema> {
  return parseEnv(anthropicEnvSchema, source, "Anthropic");
}

/** Voice generation only needs ElevenLabs. */
export function getElevenLabsEnv(source: EnvSource = process.env): z.infer<typeof elevenLabsEnvSchema> {
  return parseEnv(elevenLabsEnvSchema, source, "ElevenLabs");
}

export function getAtonomEnv(source: EnvSource = process.env): z.infer<typeof atonomEnvSchema> {
  return parseEnv(atonomEnvSchema, source, "Atonom");
}

export function getLookUpEnv(source: EnvSource = process.env): z.infer<typeof lookUpEnvSchema> {
  return parseEnv(lookUpEnvSchema, source, "script research");
}

export function getAiEnv(source: EnvSource = process.env): AiEnv {
  return parseEnv(aiEnvSchema, source, "AI provider");
}

export function getNotifyEnv(source: EnvSource = process.env): NotifyEnv {
  return parseEnv(notifyEnvSchema, source, "notification");
}

export function getRenderWorkerEnv(source: EnvSource = process.env): RenderWorkerEnv {
  return parseEnv(renderWorkerEnvSchema, source, "render worker");
}

export function getStripeEnv(source: EnvSource = process.env): StripeEnv {
  return parseEnv(stripeEnvSchema, source, "Stripe");
}

export function getStripeSecretEnv(source: EnvSource = process.env): StripeSecretEnv {
  return parseEnv(stripeSecretEnvSchema, source, "Stripe");
}

export function getStripeWebhookEnv(source: EnvSource = process.env): StripeWebhookEnv {
  return parseEnv(stripeWebhookEnvSchema, source, "Stripe webhook");
}

export function getAppUrlEnv(source: EnvSource = process.env): AppUrlEnv {
  return parseEnv(appUrlEnvSchema, source, "app address");
}

export function getCreditValueEnv(source: EnvSource = process.env): CreditValueEnv {
  return parseEnv(creditValueEnvSchema, source, "credit value");
}

export function getStyleChecksEnv(source: EnvSource = process.env): StyleChecksEnv {
  return parseEnv(styleChecksEnvSchema, source, "style checker");
}

export function getGithubAppEnv(source: EnvSource = process.env): GithubAppEnv {
  return parseEnv(githubAppEnvSchema, source, "GitHub App");
}

export function getPublishEnv(source: EnvSource = process.env): PublishEnv {
  return parseEnv(publishEnvSchema, source, "publishing");
}

export function getSocialEnv(source: EnvSource = process.env): SocialEnv {
  return parseEnv(socialEnvSchema, source, "social account");
}

export function getTriggerEnv(source: EnvSource = process.env): TriggerEnv {
  return parseEnv(triggerEnvSchema, source, "Trigger.dev");
}

/** Everything. Use at boot of workers and in CI to fail fast. */
export function getServerEnv(source: EnvSource = process.env): ServerEnv {
  return parseEnv(serverEnvSchema, source, "server");
}
