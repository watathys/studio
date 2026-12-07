import { NextResponse } from "next/server";
import { HitQuerySchema } from "@lore/shared";
import { locateOnRender } from "@/lib/review/locate";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/hit?render=<id>&frame=<n>&x=<0..1>&y=<0..1>
 * Which shot is on screen at that frame of the render's video, and which character or prop is under the point
 * (the renderer's hit map). `object_*` are null when the point is on empty space.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const params = HitQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!params.success) return NextResponse.json({ error: "Need render, frame, x and y (x and y between 0 and 1)." }, { status: 400 });

  try {
    const hit = await locateOnRender(supabase, params.data.render, params.data.frame, params.data.x, params.data.y);
    if (!hit) return NextResponse.json({ error: "Render not found." }, { status: 404 });
    return NextResponse.json({
      hook: hit.hook,
      shot_id: hit.shotId,
      object_id: hit.object?.id ?? null,
      object_name: hit.object?.name ?? null,
      object_kind: hit.object?.kind ?? null,
    });
  } catch (e) {
    console.error("[api/hit] failed:", e);
    return NextResponse.json({ error: "Could not work out what is there." }, { status: 500 });
  }
}
