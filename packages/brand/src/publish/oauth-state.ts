import { randomBytes, timingSafeEqual } from "node:crypto";
import { IdSchema } from "@lore/shared";

const STATE_BYTES = 32;

/**
 * A random value that goes to the platform and back, and stays in this browser's cookie with the brand it is for. The
 * way back only works when both are the same, so nobody can finish their own sign-in in someone else's browser.
 */
export function newState(brandId: string): { state: string; cookie: string } {
  const state = randomBytes(STATE_BYTES).toString("hex");
  return { state, cookie: `${state}.${brandId}` };
}

/** The brand the sign-in was started for, or null when it was not started in this browser. */
export function brandOfState(cookie: string | undefined, state: string | null): string | null {
  const [expected, brandId] = (cookie ?? "").split(".");
  if (!expected || !state || expected.length !== STATE_BYTES * 2) return null;
  const [a, b] = [Buffer.from(expected), Buffer.from(state)];
  return a.length === b.length && timingSafeEqual(a, b) ? (IdSchema.safeParse(brandId).data ?? null) : null;
}
