import "server-only";
import Stripe from "stripe";
import { getStripeSecretEnv } from "@lore/shared/env";

let client: Stripe | undefined;

/** The one Stripe client. Server-only; the key never reaches the browser. */
export function getStripe(): Stripe {
  client ??= new Stripe(getStripeSecretEnv().STRIPE_SECRET_KEY);
  return client;
}
