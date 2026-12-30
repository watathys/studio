import { ensureCode, READER, runCode, settledSiteLogin, skipOn, tourSite, type Visit } from "@lore/ai";
import { walkClientSite, type BriefDeps } from "@lore/brand";
import type { LoginStatus } from "@lore/shared";
import { getAtonomEnv } from "@lore/shared/env";
import type { serviceDb } from "./deps";

type Log = (message: string, data?: Record<string, unknown>) => void;

/** The reader stops opening pages after 200 seconds by itself; this is for a session that hangs. */
const READ_TIMEOUT_MS = 6 * 60_000;

/** Walks through a client's live site in Atonom's browser before their brief is written. */
export function siteWalk(db: ReturnType<typeof serviceDb>, log: Log): NonNullable<BriefDeps["tour"]> {
  return async (brand, siteUrl) => {
    const atonom = { apiKey: getAtonomEnv().ATONOM_API_KEY };
    const { data: login, error } = await db.from("brand_logins").select("login_id, login_url").eq("brand_id", brand.id).maybeSingle();
    if (error) throw new Error(`load the demo login: ${error.message}`);

    const read = async (visit: Visit, paths: readonly string[]) => {
      const codeId = await ensureCode(READER, atonom);
      const inputs = { start_url: visit.startUrl, paths: JSON.stringify(paths), skip: skipOn(visit.loginId !== null), menus: visit.loginId !== null ? "yes" : "no" };
      return (await runCode({ codeId, inputs, output: READER.output.name, loginId: visit.loginId, timeoutMs: READ_TIMEOUT_MS }, atonom)).output;
    };

    const saveStatus = async (loginId: string, status: LoginStatus) => {
      const saved = await db.from("brand_logins").update({ status, updated_at: new Date().toISOString() }).eq("brand_id", brand.id).eq("login_id", loginId);
      if (saved.error) log("the login's status was not saved", { brandId: brand.id, error: saved.error.message });
    };

    return walkClientSite(
      { name: brand.name, siteUrl, login: login && { id: login.login_id, url: login.login_url } },
      {
        log,
        async loginStatus(loginId) {
          const { status } = await settledSiteLogin(loginId, atonom);
          await saveStatus(loginId, status);
          return status;
        },
        async tour(input) {
          const tour = await tourSite(input, { read, log });
          // Atonom calls a login valid that never signed in, so what the walk saw has the last word.
          if (login && tour.isShutOut) await saveStatus(login.login_id, "failed");
          return tour;
        },
      },
    );
  };
}
