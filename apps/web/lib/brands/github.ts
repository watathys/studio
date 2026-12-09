/** The cookie that ties the way back from GitHub to the browser that started the connection. */
export const NONCE_COOKIE = "gh_install_nonce";

/** The repository the founder pasted, kept while they are away installing the GitHub App, so we can pick it for them. */
export const PENDING_REPO_COOKIE = "gh_pending_repo";

/** "owner/name", or null. */
export function cleanRepoName(value: string | null | undefined): string | null {
  return value && /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(value) ? value : null;
}
