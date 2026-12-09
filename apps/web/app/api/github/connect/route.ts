import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { signInstallState, STATE_TTL_S } from "@lore/brand";
import { getGithubAppEnv } from "@lore/shared/env";
import { workspaceIdFor } from "@/lib/brands/context";
import { cleanRepoName, NONCE_COOKIE, PENDING_REPO_COOKIE } from "@/lib/brands/github";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Starts "Connect GitHub": sends the signed-in founder to the GitHub App's install page. The `state` we send is signed
 * and holds who is connecting and a random value that is also set in a cookie, so the way back only works for the same
 * browser, within ten minutes.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const repo = cleanRepoName(request.nextUrl.searchParams.get("repo"));
  const comeBack = repo ? `/app/brands/new?source=${encodeURIComponent(`github.com/${repo}`)}` : "/app/brands/new";
  if (!user) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(comeBack)}`, request.url));

  let env;
  try {
    env = getGithubAppEnv();
  } catch {
    return NextResponse.redirect(new URL("/app/brands/new?error=github-not-set-up", request.url));
  }

  const nonce = randomBytes(16).toString("hex");
  const state = signInstallState(
    { workspaceId: await workspaceIdFor(supabase, user.id), userId: user.id, nonce, exp: Math.floor(Date.now() / 1000) + STATE_TTL_S },
    env.GITHUB_STATE_SECRET,
  );
  const res = NextResponse.redirect(`https://github.com/apps/${encodeURIComponent(env.GITHUB_APP_SLUG)}/installations/new?state=${encodeURIComponent(state)}`);
  const cookie = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/github", maxAge: STATE_TTL_S } as const;
  res.cookies.set(NONCE_COOKIE, nonce, cookie);
  if (repo) res.cookies.set(PENDING_REPO_COOKIE, repo, cookie);
  else res.cookies.delete({ name: PENDING_REPO_COOKIE, path: "/api/github" });
  return res;
}
