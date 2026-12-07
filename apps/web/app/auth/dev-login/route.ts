import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@lore/shared";
import { createClient } from "@/lib/supabase/server";

// LOCAL TESTING ONLY. Redeems the one-time token printed by `pnpm dev:seed`, so the test
// user can sign in without email. Needs a token that only the service role can mint, and
// answers 404 outside `next dev`.
export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Not found", { status: 404 });

  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const next = safeRedirectPath(searchParams.get("next"));

  if (tokenHash) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL("/login?error=auth", origin));
}
