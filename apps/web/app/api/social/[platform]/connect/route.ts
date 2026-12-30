import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, newState, oauthClient } from "@lore/brand";
import { getSocialEnv } from "@lore/shared/env";
import { loadBrandFor } from "@/lib/brands/context";
import { cookieName, cookieOptions, parsePlatform, redirectUri } from "@/lib/social/connect";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ platform: string }> };

/** "Connect TikTok": sends the founder to the platform's own sign-in page. */
export async function GET(request: NextRequest, { params }: Context): Promise<NextResponse> {
  const platform = parsePlatform((await params).platform);
  if (!platform) return NextResponse.json({ error: "Unknown platform." }, { status: 404 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));
  const brand = await loadBrandFor(supabase, request.nextUrl.searchParams.get("brand") ?? "");
  if (!brand) return NextResponse.redirect(new URL("/app/brands", request.url));

  const client = oauthClient(platform, getSocialEnv());
  if (!client) return NextResponse.redirect(new URL(`/app/brands/${brand.id}/settings?connect=not-set-up#accounts`, request.url));

  const { state, cookie } = newState(brand.id);
  const res = NextResponse.redirect(authorizeUrl(platform, { clientId: client.id, redirectUri: redirectUri(platform), state }));
  res.cookies.set(cookieName(platform), cookie, cookieOptions(platform));
  return res;
}
