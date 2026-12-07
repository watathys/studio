import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Size in bytes of a stored object, or null when it is not there. */
export async function storedSize(bucket: string, path: string): Promise<number | null> {
  const slash = path.lastIndexOf("/");
  const dir = path.slice(0, slash);
  const name = path.slice(slash + 1);
  const { data, error } = await createAdminClient().storage.from(bucket).list(dir, { search: name, limit: 10 });
  if (error) throw new Error(`storage list failed: ${error.message}`);
  const found = data.find((o) => o.name === name);
  if (!found) return null;
  const size = (found.metadata as { size?: unknown } | null)?.size;
  return typeof size === "number" ? size : 0;
}

/** Short-lived links to private files, for pages only the owner or a reviewer can open. Missing files are left out. */
export async function signedUrls(bucket: string, paths: string[], seconds = 60 * 60): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!paths.length) return out;
  const { data, error } = await createAdminClient().storage.from(bucket).createSignedUrls(paths, seconds);
  if (error) throw new Error(`signing failed: ${error.message}`);
  for (const item of data) if (item.path && item.signedUrl) out.set(item.path, item.signedUrl);
  return out;
}
