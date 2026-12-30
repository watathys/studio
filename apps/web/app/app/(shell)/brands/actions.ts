"use server";

import { revalidatePath } from "next/cache";
import { installationToken, listInstallationRepos, SourceError } from "@lore/brand";
import { DemoLoginSchema, GithubRepoSchema, IdSchema, NewBrandSchema, OwnWordsSchema, type DemoLogin } from "@lore/shared";
import { getGithubAppEnv } from "@lore/shared/env";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { authedUser, workspaceIdFor } from "@/lib/brands/context";
import { enqueueBrandJob } from "@/lib/brands/jobs";
import { saveLogin } from "@/lib/brands/logins";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_BRANDS_PER_WORKSPACE = 10;

type Source = { source_kind: "website"; name: string; source_url: string } | { source_kind: "github"; name: string; installation: string; repo: string };
/** `own`: the founder's own description of the company. `login`: a demo login, if they gave one. */
type Input = Source & { own: string; login: DemoLogin | null };

/**
 * Makes a brand from a website address or a GitHub repository, then starts reading it to write the Brand Brief.
 * A demo login is handed to Atonom first, so the first brief is written with what is behind the sign-in.
 * A repository is only accepted if the GitHub App installation (one this workspace connected) can really read it.
 */
export async function createBrand(input: Input): Promise<ActionResult<{ brandId: string; isLoginLost: boolean }>> {
  try {
    const own = OwnWordsSchema.safeParse(input.own);
    if (!own.success) throw new UserError(own.error.issues[0]?.message ?? "Tell us about your company.");
    const login = input.login ? DemoLoginSchema.safeParse(input.login) : null;
    if (login && !login.success) throw new UserError(login.error.issues[0]?.message ?? "Check the demo login.");
    const { supabase, user } = await authedUser();
    const workspaceId = await workspaceIdFor(supabase, user.id);

    const count = await supabase.from("brands").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);
    if ((count.count ?? 0) >= MAX_BRANDS_PER_WORKSPACE) throw new UserError("That is the most brands one workspace can have for now.");

    let row: { name: string; source_kind: "website" | "github"; source_url: string; github_installation_id: string | null; github_repo: string | null };
    if (input.source_kind === "website") {
      const parsed = NewBrandSchema.safeParse({ source_kind: "website", name: input.name, source_url: input.source_url.trim() });
      if (!parsed.success || parsed.data.source_kind !== "website") throw new UserError("Enter a name and a full web address, like https://example.com.");
      if (!/^https?:\/\//i.test(parsed.data.source_url)) throw new UserError("The address must start with http:// or https://.");
      row = { name: parsed.data.name, source_kind: "website", source_url: parsed.data.source_url, github_installation_id: null, github_repo: null };
    } else {
      const installation = IdSchema.safeParse(input.installation);
      const repo = GithubRepoSchema.safeParse(input.repo.trim());
      if (!installation.success || !repo.success) throw new UserError("Pick a repository from the list.");
      const name = input.name.trim();
      if (!name || name.length > 80) throw new UserError("Give the brand a name (up to 80 characters).");

      // Through the user's client: RLS only shows installations of their own workspaces.
      const inst = await supabase.from("github_installations").select("id, workspace_id, installation_id").eq("id", installation.data).maybeSingle();
      if (!inst.data || inst.data.workspace_id !== workspaceId) throw new UserError("That GitHub connection was not found. Connect GitHub again.");

      let readable: string[];
      try {
        const env = getGithubAppEnv();
        const token = await installationToken({ appId: env.GITHUB_APP_ID, privateKey: env.GITHUB_APP_PRIVATE_KEY }, Number(inst.data.installation_id));
        readable = (await listInstallationRepos(token)).map((r) => r.fullName.toLowerCase());
      } catch (e) {
        if (e instanceof SourceError) throw new UserError(e.message);
        console.error("[brands] could not list repositories:", e);
        throw new UserError("We could not reach GitHub. Try again in a minute.");
      }
      if (!readable.includes(repo.data.toLowerCase())) throw new UserError("The app is not installed on that repository. Add it on GitHub, then try again.");
      row = { name, source_kind: "github", source_url: `https://github.com/${repo.data}`, github_installation_id: inst.data.id, github_repo: repo.data };
    }

    const admin = createAdminClient();
    const created = await admin.from("brands").insert({ ...row, workspace_id: workspaceId, created_by: user.id }).select("id").single();
    if (created.error || !created.data) throw new Error(`create brand failed: ${created.error?.message}`);

    let isLoginLost = false;
    if (login) {
      try {
        await saveLogin({ id: created.data.id, name: row.name }, login.data);
      } catch (e) {
        // The brief can do without it; the founder is told on the next page and can give it again there.
        isLoginLost = true;
        console.error("[brands] brand made but the demo login was not saved:", e instanceof Error ? e.message : e);
      }
    }

    try {
      await enqueueBrandJob(created.data.id, "brief", { own_words: own.data }, user.id);
    } catch (e) {
      // The brand exists; the brief page has a button to try reading again.
      console.error("[brands] brand made but the brief could not be started:", e);
    }
    revalidatePath("/app/brands");
    return { ok: true, brandId: created.data.id, isLoginLost };
  } catch (e) {
    return fail(e);
  }
}
