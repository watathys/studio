// `pnpm --filter @lore/worker-render register-styles` shows what would change; add `--write` to change it.
import { StylePackDataSchema } from "@lore/shared";
import { createServiceClient } from "../supabase";
import { registerStyles } from "./register";
import { supabaseStylesDb } from "./supabase-styles";

// Loaded at run time only: the style packs are React (TSX) code, which this worker's type check does not cover.
const STYLE_DATA = "@lore/renderer/style-data";
const raw = ((await import(STYLE_DATA)) as { FIRST_PARTY_STYLE_DATA: unknown }).FIRST_PARTY_STYLE_DATA;
if (!Array.isArray(raw)) throw new Error(`${STYLE_DATA} did not export a list of styles.`);
const styles = raw.map((item: { name?: unknown }) => {
  if (typeof item.name !== "string" || !item.name) throw new Error("A first-party style has no name.");
  return { ...StylePackDataSchema.parse(item), name: item.name };
});

const write = process.argv.includes("--write");
const report = await registerStyles(styles, supabaseStylesDb(createServiceClient()), { write });
for (const line of report) console.log(line);
if (!write) console.log("Nothing was changed. Run again with --write to apply.");
