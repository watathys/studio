import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { findCc0Sounds, openverseToken } from "@lore/ai";
import { buildKit, readKit, type Report } from "./build";
import { assertTools, OUT_DIR } from "./tools";

const USAGE = `Sound kit.

  pnpm sound:find "door bell"
      Searches Freesound's CC0 sounds (through Openverse) and prints their ids. To use one, add it to
      workers/render/sound-kit/kit.json with "from": "openverse:<id>".

  pnpm sound:kit [id ...]
      Makes every sound in kit.json (or only the ones named) into workers/render/.renders/sound-kit,
      then checks and listens to each.

  Put them in the library afterwards with:
      pnpm sound:seed sfx workers/render/.renders/sound-kit/sfx
      pnpm sound:seed music workers/render/.renders/sound-kit/music`;

/** With the free key in .env.local Openverse allows far more searches. It also works without. */
async function keyToken(): Promise<string | undefined> {
  const { OPENVERSE_CLIENT_ID: id, OPENVERSE_CLIENT_SECRET: secret } = process.env;
  return id && secret ? openverseToken(id, secret) : undefined;
}

async function find(query: string): Promise<void> {
  const token = await keyToken();
  const sounds = await findCc0Sounds(query, token ? { token } : {});
  if (sounds.length === 0) console.log("Nothing found. Try fewer or plainer words.");
  for (const s of sounds) console.log(`${s.id}  ${s.seconds.toFixed(1).padStart(6)} s  ${s.title} (${s.creator})  ${s.page}`);
}

const line = (r: Report) => `  ${r.id.padEnd(20)} z ${r.z.toFixed(1).padStart(4)} ${r.verdict.padEnd(9)} ${r.flags.join(",") || "clean"}  sounds like: ${r.like.join("; ")}`;

/** A partial build updates its own lines of the report and keeps the rest. */
async function saveReport(report: Report[], partial: boolean): Promise<void> {
  const path = join(OUT_DIR, "report.json");
  const before = partial && existsSync(path) ? (JSON.parse(await readFile(path, "utf8")) as Report[]) : [];
  const kept = before.filter((old) => !report.some((r) => r.id === old.id));
  await writeFile(path, JSON.stringify([...kept, ...report], null, 2));
}

async function build(ids: string[]): Promise<void> {
  assertTools();
  const report = await buildKit(await readKit(), ids, await keyToken());
  await saveReport(report, ids.length > 0);
  const doubtful = report.filter((r) => r.flags.length > 0 || r.verdict === "weak" || r.verdict === "no match");
  console.log(`\nDone: ${report.length} effects in ${OUT_DIR}`);
  if (doubtful.length) console.log(`\nListen to these before you use them (${doubtful.length}):\n${doubtful.map(line).join("\n")}`);
}

const [command, ...rest] = process.argv.slice(2);
const job = command === "find" && rest.length ? find(rest.join(" ")) : command === "build" ? build(rest) : Promise.reject(new Error(USAGE));
job.catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
