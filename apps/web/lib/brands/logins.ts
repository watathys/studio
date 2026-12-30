import "server-only";
import { deleteSiteLogin, readSiteLogin, recheckSiteLogin, saveSiteLogin, SignInError, type SignInTrouble, type SiteLogin } from "@lore/ai";
import { BrandLoginSchema, type BrandLogin, type DemoLogin, type LoginStatus } from "@lore/shared";
import { getAtonomEnv } from "@lore/shared/env";
import { UserError } from "@/lib/action-helpers";
import { createAdminClient } from "@/lib/supabase/admin";

/** A client's demo login. Atonom holds the username and password; our table only has its number there. */

const atonom = () => ({ apiKey: getAtonomEnv().ATONOM_API_KEY });

export async function loadLogin(brandId: string): Promise<BrandLogin | null> {
  const { data, error } = await createAdminClient().from("brand_logins").select("*").eq("brand_id", brandId).maybeSingle();
  if (error) throw new Error(`login query failed: ${error.message}`);
  return data ? BrandLoginSchema.parse(data) : null;
}

/** Takes a login out of Atonom that nothing points at any more. */
async function forget(loginId: string): Promise<void> {
  try {
    await deleteSiteLogin(loginId, atonom());
  } catch (e) {
    console.error(`[logins] ${loginId} is still in Atonom and must be removed there:`, e instanceof Error ? e.message : e);
  }
}

const TROUBLE: Record<SignInTrouble, string> = {
  refused: "Your site did not accept this login. Check the username and password.",
  person: "Your site asks for something more than a password, like a code from an email. Use a demo account without that step.",
  no_form: "We could not find where to sign in with a password on that page. Check the address of your sign-in page.",
};

/** Signs in with it once, so a login that is saved is one that works. */
async function tryLogin(name: string, login: DemoLogin): Promise<SiteLogin> {
  try {
    return await saveSiteLogin({ name: `Lore Studio: ${name}`, loginUrl: login.login_url, username: login.username, password: login.password }, atonom());
  } catch (e) {
    if (e instanceof SignInError) throw new UserError(TROUBLE[e.trouble]);
    throw e;
  }
}

export async function saveLogin(brand: { id: string; name: string }, login: DemoLogin): Promise<void> {
  const before = await loadLogin(brand.id);
  const saved = await tryLogin(brand.name, login);
  const now = new Date().toISOString();
  const { error } = await createAdminClient().from("brand_logins").upsert({ brand_id: brand.id, login_id: saved.id, login_url: login.login_url, status: saved.status, updated_at: now });
  if (error) {
    await forget(saved.id);
    throw new Error(`login was not saved: ${error.message}`);
  }
  if (before) await forget(before.login_id);
}

/** Asks Atonom whether it could sign in. `isLate`: the check has been going for long, so have it done again. */
export async function checkLogin(brandId: string, isLate: boolean): Promise<LoginStatus | null> {
  const login = await loadLogin(brandId);
  if (!login) return null;
  const { status } = await readSiteLogin(login.login_id, atonom());
  if (status === "pending" && isLate) await recheckSiteLogin(login.login_id, atonom());
  if (status !== login.status) {
    const { error } = await createAdminClient().from("brand_logins").update({ status }).eq("brand_id", brandId).eq("login_id", login.login_id);
    if (error) throw new Error(`login status was not saved: ${error.message}`);
  }
  return status;
}

/** Out of Atonom first: when that fails, the row still says which login is there. */
export async function removeLogin(brandId: string): Promise<void> {
  const login = await loadLogin(brandId);
  if (!login) return;
  try {
    await deleteSiteLogin(login.login_id, atonom());
  } catch (e) {
    console.error("[logins] could not remove a login:", e instanceof Error ? e.message : e);
    throw new UserError("The login could not be removed just now. Please try again.");
  }
  const { error } = await createAdminClient().from("brand_logins").delete().eq("brand_id", brandId);
  if (error) throw new Error(`login was not removed: ${error.message}`);
}
