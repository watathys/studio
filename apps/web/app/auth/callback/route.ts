import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@lore/shared";
import { createClient } from "@/lib/supabase/server";

// Landing point for both the magic link and the Google OAuth redirect (PKCE).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }

  return NextResponse.redirect(new URL("/login?error=auth", origin));
}
