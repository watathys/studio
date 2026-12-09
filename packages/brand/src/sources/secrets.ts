// Keeps a business's secrets out of everything we read from its repo. Two layers:
//  1. files that are secrets by their name (keys, .env, credentials) are never downloaded at all;
//  2. any text we do read has well-known key shapes removed before it is stored or shown to a model.
// Both are deliberately conservative: a false alarm costs one skipped file, a miss leaks a key.

const SENSITIVE_NAME = [
  /^\.env(\..+)?$/i, // .env, .env.local, .env.production
  /\.(pem|p8|p12|pfx|key|keystore|jks|mobileprovision|ppk|asc|gpg)$/i,
  /^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i,
  /^(credentials|service[-_]?account.*|client[-_]secret.*)\.json$/i,
  /^secrets?\.(json|ya?ml|toml|txt|env)$/i,
  /^\.(npmrc|netrc|pypirc|htpasswd)$/i,
];
const SAFE_NAME = /^\.env\.(example|sample|template|defaults?)$/i;
const SENSITIVE_DIR = /(^|\/)(secrets?|\.ssh|private[-_]?keys?)\//i;

/** True for a path we must never download or send anywhere, whatever it contains. */
export function isSensitivePath(path: string): boolean {
  const name = path.split("/").pop() ?? path;
  if (SAFE_NAME.test(name)) return false;
  return SENSITIVE_DIR.test(path) || SENSITIVE_NAME.some((re) => re.test(name));
}

const SECRET_SHAPES: RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g, // AWS access key id
  /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/g, // GitHub tokens
  /\bgithub_pat_[A-Za-z0-9_]{30,}\b/g,
  /\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]{16,}\b/g, // Stripe
  /\bsk-(ant-)?[A-Za-z0-9_-]{20,}\b/g, // Anthropic, OpenAI
  /\bAIza[0-9A-Za-z_-]{35}\b/g, // Google API key
  /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g, // Slack
  /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, // JWTs (Supabase service keys among them)
];

/** Removes anything that looks like a key or token. `count` says how many were removed. */
export function redactSecrets(text: string): { text: string; count: number } {
  let count = 0;
  let out = text;
  for (const re of SECRET_SHAPES) {
    out = out.replace(re, () => {
      count += 1;
      return "[removed secret]";
    });
  }
  return { text: out, count };
}

const TEMPLATE_README = [
  /welcome to your lovable project/i,
  /bootstrapped with \[?`?create[- ]next[- ]app/i,
  /bootstrapped with \[create react app\]/i,
  /^#\s*react \+ typescript \+ vite/im,
  /this template provides a minimal setup to get react working/i,
];

/** A starter-template README says how to run the code, not what the product is: reading it only misleads the brief. */
export function isTemplateReadme(text: string): boolean {
  return TEMPLATE_README.some((re) => re.test(text));
}
