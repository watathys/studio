import { NextResponse, type NextRequest } from "next/server";
import { brandOfState, oauthClient } from "@lore/brand";
import type { Platform } from "@lore/shared";
import { getSocialEnv } from "@lore/shared/env";
import { loadBrandFor } from "@/lib/brands/context";
import { connectWithCode, cookieName, cookieOptions, parsePlatform, type ConnectError } from "@/lib/social/connect";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ platform: string }> };

/**
 * The platform sends the founder back here with a one-time code. It only counts when the sign-in was started in this
 * browser (our random state matches its cookie) and the signed-in person is still a member of that brand.
 */
export async function GET(request: NextRequest, { params }: Context): Promise<NextResponse> {
  const platform = parsePlatform((await params).platform);
  if (!platform) return NextResponse.json({ error: "Unknown platform." }, { status: 404 });
  const query = request.nextUrl.searchParams;

  const brandId = brandOfState(request.cookies.get(cookieName(platform))?.value, query.get("state"));
  if (!brandId) return finish(request, platform, "/app/brands?connect=expired");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return finish(request, platform, "/login");
  const brand = await loadBrandFor(supabase, brandId);
  if (!brand) return finish(request, platform, "/app/brands");

  const settings = (result: ConnectError | Platform) => finish(request, platform, `/app/brands/${brand.id}/settings?connect=${result}#accounts`);
  const code = query.get("code");
  if (!code) return settings(query.get("error") ? "cancelled" : "expired");
  const client = oauthClient(platform, getSocialEnv());
  if (!client) return settings("not-set-up");

  try {
    await connectWithCode(brand, platform, client, code);
    return settings(platform);
  } catch (e) {
    console.error(`[social] connecting ${platform} failed:`, e instanceof Error ? e.message : "unknown error");
    return settings("refused");
  }
}

/** Goes on to a page of ours. The state is used up, whatever happened. */
function finish(request: NextRequest, platform: Platform, path: string): NextResponse {
  const res = NextResponse.redirect(new URL(path, request.url));
  res.cookies.delete({ name: cookieName(platform), path: cookieOptions(platform).path });
  return res;
}
