import { SourceError } from "../net/public-fetch";

/** A message safe to put in front of the founder. */
export class BrandError extends Error {
  override name = "BrandError";
}

const GENERIC = "Something went wrong on our side. Try again in a minute; if it keeps happening, tell us.";

/** What the founder sees for an error: our own messages as they are, anything else as a plain sentence. */
export function founderMessage(e: unknown): string {
  return e instanceof BrandError || e instanceof SourceError ? e.message.slice(0, 500) : GENERIC;
}
