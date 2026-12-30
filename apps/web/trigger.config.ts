import { defineConfig } from "@trigger.dev/sdk";
import { ffmpeg, syncEnvVars } from "@trigger.dev/build/extensions/core";

/** Secrets the pipeline tasks need at run time. Copied from the deploying shell's env (see .env.example). */
const TASK_ENV = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "ANTHROPIC_API_KEY",
  "ELEVENLABS_API_KEY",
  // Notify step: email (Resend) and web push (VAPID). Either channel is skipped when its keys are missing.
  "APP_URL",
  "RESEND_API_KEY",
  "RESEND_FROM",
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
  // Creator payouts: what one credit is worth, and the Stripe key that sends the money.
  "CREDIT_VALUE_CENTS",
  "STRIPE_SECRET_KEY",
  // Brand mode: reading GitHub repositories, and how videos are posted (`dry-run` unless set to `live`), and our app with
  // each platform (sign-ins are renewed while the worker posts).
  "GITHUB_APP_ID",
  "GITHUB_APP_PRIVATE_KEY",
  "PUBLISH_ADAPTER",
  "INSTAGRAM_API_VERSION",
  "INSTAGRAM_APP_ID",
  "INSTAGRAM_APP_SECRET",
  "TIKTOK_CLIENT_KEY",
  "TIKTOK_CLIENT_SECRET",
  "YOUTUBE_CLIENT_ID",
  "YOUTUBE_CLIENT_SECRET",
  // The script team in Atonom.
  "ATONOM_API_KEY",
  "YOUTUBE_API_KEY",
  "INSTAGRAM_LOOKUP_USER_ID",
  "INSTAGRAM_LOOKUP_TOKEN",
  "X_BEARER_TOKEN",
];

export default defineConfig({
  project: process.env.TRIGGER_PROJECT_REF ?? "",
  dirs: ["./trigger"],
  // Voice runs several text-to-speech calls plus audio processing. Tasks that run longer set their own.
  maxDuration: 900,
  retries: {
    enabledInDev: false,
    default: { maxAttempts: 2, minTimeoutInMs: 2_000, maxTimeoutInMs: 20_000, factor: 2 },
  },
  build: {
    extensions: [
      // The voice step cleans up audio with ffmpeg. The extension sets FFMPEG_PATH.
      ffmpeg({ version: "7" }),
      syncEnvVars(() => TASK_ENV.flatMap((name) => (process.env[name] ? [{ name, value: process.env[name]!, isSecret: true }] : []))),
    ],
  },
});
