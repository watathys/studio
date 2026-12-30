import { ShotSchema, type Shot } from "@lore/shared";
import { z } from "zod";
import { formatZodIssues } from "../generate-json";

/** A JSON patch operation on ONE shot. Paths are inside the shot: `/set`, `/camera/framing`, `/cast/0/face`, `/props/-`. */
export const PatchOpSchema = z.object({
  op: z.enum(["replace", "add", "remove"]),
  path: z.string().regex(/^\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/, "path looks like /set or /camera/framing or /cast/0/face"),
  value: z.unknown().optional(),
});
export type PatchOp = z.infer<typeof PatchOpSchema>;

/** The self-review fixes the picture. It never retimes or renames shots. */
const LOCKED = new Set(["id", "part", "start", "end"]);

const isIndex = (k: string) => /^\d+$/.test(k);

/** Applies the operations to a copy of the shot and re-checks it against the Shot schema. */
export function applyShotPatch(shot: Shot, ops: PatchOp[]): { shot: Shot } | { problems: string[] } {
  const root = structuredClone(shot) as Record<string, unknown>;
  const problems: string[] = [];

  for (const op of ops) {
    const keys = op.path.slice(1).split("/");
    if (LOCKED.has(keys[0]!)) {
      problems.push(`${op.op} ${op.path}: /${keys[0]} cannot be changed by a patch.`);
      continue;
    }
    if (keys[0] === "footage" && (op.op !== "remove" || keys.length > 1)) {
      problems.push(`${op.op} ${op.path}: film of the website can only be taken out of a shot (remove /footage).`);
      continue;
    }
    // Walk to the parent of the last key.
    let parent: unknown = root;
    let ok = true;
    const last = keys[keys.length - 1]!;
    for (const [i, key] of keys.slice(0, -1).entries()) {
      let next: unknown = Array.isArray(parent) ? parent[Number(key)] : (parent as Record<string, unknown> | undefined)?.[key];
      // Adding the first item to an optional list ("/props/-") creates the list.
      if (next === undefined && op.op === "add" && i === keys.length - 2 && (last === "-" || last === "0") && !Array.isArray(parent)) {
        next = (parent as Record<string, unknown>)[key] = [];
      }
      if (next === undefined || next === null || typeof next !== "object") {
        ok = false;
        break;
      }
      parent = next;
    }
    if (!ok) {
      problems.push(`${op.op} ${op.path}: the path does not exist in shot ${shot.id}.`);
      continue;
    }
    if (Array.isArray(parent)) {
      const index = last === "-" ? parent.length : isIndex(last) ? Number(last) : NaN;
      if (Number.isNaN(index) || index > parent.length || (op.op !== "add" && index >= parent.length)) {
        problems.push(`${op.op} ${op.path}: no such item in shot ${shot.id}.`);
      } else if (op.op === "add") parent.splice(index, 0, op.value);
      else if (op.op === "remove") parent.splice(index, 1);
      else parent[index] = op.value;
    } else {
      const obj = parent as Record<string, unknown>;
      if (op.op === "remove") delete obj[last];
      else if (op.op === "replace" && !(last in obj)) problems.push(`replace ${op.path}: shot ${shot.id} has no "${last}" to replace (use add).`);
      else if (op.value === undefined) problems.push(`${op.op} ${op.path}: a value is required.`);
      else obj[last] = op.value;
    }
  }
  if (problems.length) return { problems };

  const parsed = ShotSchema.safeParse(root);
  if (!parsed.success) return { problems: formatZodIssues(parsed.error).map((p) => `shot ${shot.id} after the patch: ${p}`) };
  return { shot: parsed.data };
}
