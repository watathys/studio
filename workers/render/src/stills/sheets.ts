import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { TILE_H, TILE_W } from "./constants";

const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";

const run = (args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const proc = spawn(FFMPEG, ["-v", "error", "-y", ...args]);
    let stderr = "";
    proc.stderr.on("data", (c: Buffer) => (stderr += c.toString()));
    proc.on("error", (e) => reject(new Error(`could not start ffmpeg (${FFMPEG}): ${e.message}`)));
    proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${stderr.trim().slice(0, 300)}`))));
  });

/**
 * Tiles stills (in the order given) into one contact sheet jpg, `columns` per row, each tile 270 x 480.
 * Shot names are not drawn on the tiles (that needs a font); the manifest lists which shot sits in which tile.
 */
export async function buildContactSheet(files: string[], columns: number, output: string): Promise<void> {
  if (files.length === 0) throw new Error("no stills to tile");
  // ffmpeg reads a numbered sequence; link the stills under sequential names in a scratch folder.
  const scratch = await fs.mkdtemp(path.join(path.dirname(output), "tiles-"));
  try {
    await Promise.all(files.map((f, i) => fs.copyFile(f, path.join(scratch, `t${String(i + 1).padStart(3, "0")}.jpg`))));
    const rows = Math.ceil(files.length / columns);
    await run([
      "-framerate", "1",
      "-i", path.join(scratch, "t%03d.jpg"),
      "-vf", `scale=${TILE_W}:${TILE_H},tile=${Math.min(columns, files.length)}x${rows}:padding=0`,
      "-frames:v", "1",
      "-q:v", "4",
      output,
    ]);
  } finally {
    await fs.rm(scratch, { recursive: true, force: true });
  }
}
