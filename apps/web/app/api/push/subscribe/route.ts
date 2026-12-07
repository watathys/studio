import { NextResponse } from "next/server";
import { PushSubscriptionInputSchema } from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Saves this browser's push subscription for the signed-in user (writes are service-role only). */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const parsed = PushSubscriptionInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "That is not a push subscription." }, { status: 400 });

  const { error } = await createAdminClient()
    .from("push_subscriptions")
    .upsert(
      { profile_id: user.id, endpoint: parsed.data.endpoint, p256dh: parsed.data.keys.p256dh, auth: parsed.data.keys.auth, user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null },
      { onConflict: "endpoint" },
    );
  if (error) return NextResponse.json({ error: "Could not save it." }, { status: 500 });
  return NextResponse.json({ ok: true });
}

/** Forgets this browser's subscription (only the user's own). */
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const parsed = PushSubscriptionInputSchema.pick({ endpoint: true }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Missing endpoint." }, { status: 400 });
  await createAdminClient().from("push_subscriptions").delete().eq("profile_id", user.id).eq("endpoint", parsed.data.endpoint);
  return NextResponse.json({ ok: true });
}
