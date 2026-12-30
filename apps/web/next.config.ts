import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// One env file for the whole monorepo: <repo root>/.env.local
const repoRoot = path.resolve(process.cwd(), "../..");
// forceReload: Next has already loaded apps/web's env by now, and without it this call returns early and reads nothing.
loadEnvConfig(repoRoot, process.env.NODE_ENV !== "production", console, true);

// Mirror the shared SUPABASE_* names into the NEXT_PUBLIC_ ones before Next starts, so they are inlined everywhere
// (the `env` block below alone was not reaching the proxy bundle: every page answered 500 "Invalid public environment").
for (const [publicName, sharedName] of [
  ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL"],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_ANON_KEY"],
  ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PUBLIC_KEY"],
] as const) {
  const value = process.env[sharedName];
  if (!process.env[publicName] && value) process.env[publicName] = value;
}

const nextConfig: NextConfig = {
  transpilePackages: ["@lore/shared", "@lore/ai", "@lore/renderer"],
  // Next prints what a form sent, and one form takes the password of a demo login.
  logging: { serverFunctions: false },
  turbopack: { root: repoRoot },
  // A tab opened again within half a minute shows at once. Saving something, and every live update of a brand
  // (router.refresh in BrandLive), throws these copies away, so they never hide a change.
  experimental: { staleTimes: { dynamic: 30 } },
  // The URL and anon key are public by design (RLS protects data). Expose them
  // to the browser from the same SUPABASE_* variables the server uses, so there
  // is one source of truth. The service role key is never listed here.
  env: {
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY ?? "",
    // The VAPID public key is meant to be public (browsers need it to subscribe to web push).
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? process.env.VAPID_PUBLIC_KEY ?? "",
  },
};

export default nextConfig;
