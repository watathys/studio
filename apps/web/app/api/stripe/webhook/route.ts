import { getStripeWebhookEnv } from "@lore/shared/env";
import { saveAccountState } from "@/lib/creators/payout-account";
import { getStripe } from "@/lib/stripe";

// The raw body is needed to check Stripe's signature, so nothing here may parse it first.
export const dynamic = "force-dynamic";

/**
 * Stripe -> us, as a Connect endpoint ("events on connected accounts"). Only events that carry a valid signature are
 * believed. `account.updated`: a creator finished (or broke) their setup, so save whether we can pay them.
 * Everything else is acknowledged and ignored.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("missing signature", { status: 400 });

  let event;
  try {
    const env = getStripeWebhookEnv();
    event = getStripe().webhooks.constructEvent(await request.text(), signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    console.error("[stripe webhook] rejected:", e instanceof Error ? e.message : e);
    return new Response("invalid signature", { status: 400 });
  }

  try {
    if (event.type === "account.updated") {
      await saveAccountState(event.data.object);
    }
  } catch (e) {
    // 500 makes Stripe retry later.
    console.error(`[stripe webhook] ${event.type} failed:`, e instanceof Error ? e.message : e);
    return new Response("handler failed", { status: 500 });
  }
  return new Response(null, { status: 200 });
}
