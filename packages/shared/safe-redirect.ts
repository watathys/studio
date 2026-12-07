/**
 * Only allow same-site relative paths as post-login redirect targets, so
 * `?next=` cannot be used as an open redirect.
 */
export function safeRedirectPath(input: string | null | undefined, fallback = "/app"): string {
  if (!input) return fallback;
  if (!input.startsWith("/")) return fallback; // absolute or scheme-relative-less URL
  if (input.startsWith("//")) return fallback; // protocol-relative: //evil.com
  if (input.includes("\\")) return fallback; // browsers treat \ like /
  if (/[\u0000-\u001f\u007f]/.test(input)) return fallback; // control chars
  return input;
}
