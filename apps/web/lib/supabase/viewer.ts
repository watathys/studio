import "server-only";
import { cache } from "react";
import { createClient } from "./server";

export type Viewer = { id: string; email: string | null };

/**
 * Who is looking at this page. The token's signature is checked here, against Supabase's public key, so a page does not
 * wait for a trip to the sign-in server. Only for showing pages: anything that changes something asks the sign-in
 * server (`authed`, `authedUser`), and what rows a page can read is still decided by RLS.
 */
export const viewer = cache(async (): Promise<Viewer | null> => {
  const { data } = await (await createClient()).auth.getClaims();
  return data ? { id: data.claims.sub, email: data.claims.email ?? null } : null;
});
