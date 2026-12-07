import { createHmac, createSign, timingSafeEqual } from "node:crypto";

const b64url = (input: Buffer | string): string => Buffer.from(input).toString("base64url");

/** The short-lived token that proves we are the GitHub App (RS256, 9 minutes; GitHub allows up to 10). */
export function createAppJwt(appId: string, privateKeyPem: string, nowS = Math.floor(Date.now() / 1000)): string {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  // Back-dated a minute: GitHub rejects tokens from a clock that is slightly ahead of its own.
  const payload = b64url(JSON.stringify({ iat: nowS - 60, exp: nowS + 540, iss: appId }));
  const signature = createSign("RSA-SHA256").update(`${header}.${payload}`).sign(privateKeyPem);
  return `${header}.${payload}.${b64url(signature)}`;
}

export type InstallState = { workspaceId: string; userId: string; nonce: string; exp: number };

export const STATE_TTL_S = 600;

/** `state` for the GitHub install round trip: signed, so only we can make one, and short-lived. */
export function signInstallState(state: InstallState, secret: string): string {
  const body = b64url(JSON.stringify(state));
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

/** The state if it is ours, unchanged and not expired; otherwise null. */
export function verifyInstallState(token: string, secret: string, nowS = Math.floor(Date.now() / 1000)): InstallState | null {
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const expected = createHmac("sha256", secret).update(body).digest();
  let given: Buffer;
  try {
    given = Buffer.from(sig, "base64url");
  } catch {
    return null;
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<InstallState>;
    if (typeof s.workspaceId !== "string" || typeof s.userId !== "string" || typeof s.nonce !== "string" || typeof s.exp !== "number") return null;
    return s.exp > nowS ? (s as InstallState) : null;
  } catch {
    return null;
  }
}
