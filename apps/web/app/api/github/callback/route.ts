import { NextResponse, type NextRequest } from "next/server";
import { exchangeUserCode, SourceError, userInstallations, verifyInstallState } from "@lore/brand";
import { getGithubAppEnv } from "@lore/shared/env";
import { cleanRepoName, NONCE_COOKIE, PENDING_REPO_COOKIE } from "@/lib/brands/github";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const back = (request: NextRequest, error?: string) => {
  const res = NextResponse.redirect(new URL(`/app/brands/new${error ? `?error=${error}` : ""}`, request.url));
  res.cookies.delete({ name: NONCE_COOKIE, path: "/api/github" });
  res.cookies.delete({ name: PENDING_REPO_COOKIE, path: "/api/github" });
  return res;
};

/**
 * GitHub sends the founder back here after installing the app. An installation id in a link proves nothing (anyone can
 * type one), so it is only saved if (1) our signed state is intact and belongs to this signed-in person and browser, and
 * (2) GitHub itself says this person can use that installation (the one-time `code` is exchanged for their token).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const installationId = Number(params.get("installation_id"));
  const code = params.get("code");
  const state = params.get("state");
  if (!Number.isInteger(installationId) || installationId <= 0 || !code || !state) return back(request, "github-link");

  let env;
  try {
    env = getGithubAppEnv();
  } catch {
    return back(request, "github-not-set-up");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const verified = verifyInstallState(state, env.GITHUB_STATE_SECRET);
  const nonce = request.cookies.get(NONCE_COOKIE)?.value;
  if (!verified || verified.userId !== user.id || !nonce || nonce !== verified.nonce) return back(request, "github-link");

  try {
    const userToken = await exchangeUserCode({ clientId: env.GITHUB_APP_CLIENT_ID, clientSecret: env.GITHUB_APP_CLIENT_SECRET }, code);
    const mine = (await userInstallations(userToken)).find((i) => i.id === installationId);
    if (!mine) return back(request, "github-not-yours");

    // The workspace comes from the signed state, and the user must still be a member of it.
    const member = await supabase.from("workspace_members").select("workspace_id").eq("workspace_id", verified.workspaceId).eq("profile_id", user.id).maybeSingle();
    if (!member.data) return back(request, "github-link");

    const saved = await createAdminClient()
      .from("github_installations")
      .upsert(
        { workspace_id: verified.workspaceId, installation_id: installationId, account_login: mine.login, account_type: mine.type, created_by: user.id },
        { onConflict: "workspace_id,installation_id" },
      )
      .select("id")
      .single();
    if (saved.error || !saved.data) throw new Error(saved.error?.message ?? "no row");

    const repo = cleanRepoName(request.cookies.get(PENDING_REPO_COOKIE)?.value);
    const res = NextResponse.redirect(new URL(`/app/brands/new?installation=${saved.data.id}${repo ? `&repo=${encodeURIComponent(repo)}` : ""}`, request.url));
    res.cookies.delete({ name: NONCE_COOKIE, path: "/api/github" });
    res.cookies.delete({ name: PENDING_REPO_COOKIE, path: "/api/github" });
    return res;
  } catch (e) {
    console.error("[github] install callback failed:", e instanceof Error ? e.message : e);
    return back(request, e instanceof SourceError ? "github-refused" : "github-failed");
  }
}
