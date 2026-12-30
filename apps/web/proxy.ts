import type { NextRequest } from "next/server";
import { updateSession, redirectWithCookies } from "@/lib/supabase/proxy";

// Next.js 16 renamed `middleware` to `proxy`. Same job: runs before routes.
export async function proxy(request: NextRequest) {
  const { response, isSignedIn } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  // /creators itself is the public landing page; everything under it needs a signed-in user.
  const isProtected = pathname === "/app" || pathname.startsWith("/app/") || pathname.startsWith("/creators/");
  if (isProtected && !isSignedIn) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname + search);
    return redirectWithCookies(url, response);
  }

  if (pathname === "/login" && isSignedIn) {
    return redirectWithCookies(new URL("/app", request.url), response);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm|ico)$).*)"],
};
