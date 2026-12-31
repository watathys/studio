import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KIT_DIR } from "../paths";

// The scan runs in the Python that builds use. Where that is not set up yet, there is nothing to test it with.
const toolsDir = path.join(os.homedir(), ".lore-films/_tools");
const python = fs.existsSync(toolsDir)
  ? fs.readdirSync(toolsDir).filter((d) => d.startsWith("python-")).map((d) => path.join(toolsDir, d, "bin/python")).find((p) => fs.existsSync(p))
  : undefined;

/** 4 s of a slowly moving picture, with `change` done to its frames `v` (n, 480, 270; 0 to 255). */
const FILM = (change: string, out: string) => `
import numpy as np, subprocess
y, x = np.mgrid[0:480, 0:270]; n = 120
def pic(i, s): return 120 + 60*np.sin(x/23 + i/40 + s) + 50*np.cos(y/31 - i/55 + 2*s)
v = np.stack([pic(i, 0 if i < 60 else 2) for i in range(n)])
r = np.hypot(x - 135, y - 220)
${change}
raw = np.clip(v, 0, 255).astype(np.uint8).tobytes()
subprocess.run(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","gray","-s","270x480","-r","30","-i","-","-pix_fmt","yuv420p","-crf","12",${JSON.stringify(out)}], input=raw, check=True)`;

describe.skipIf(!python)("the scan for bad frames", () => {
  let dir: string;
  beforeAll(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "scan-")); });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
  const scan = (name: string, change: string): { glitch: number[]; flat: number[]; scan_works: boolean } => {
    const out = path.join(dir, `${name}.mp4`);
    execFileSync(python!, ["-c", FILM(change, out)]);
    return JSON.parse(execFileSync(python!, [path.join(KIT_DIR, "scripts/scan.py"), out, "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  };

  it("passes a lamp that goes down and another one that comes up", () => {
    const f = scan("lamp", "for i in range(40, 80): v[i] *= np.clip((abs(i - 60) - 7) / 13, 0, 1)");
    expect(f).toMatchObject({ scan_works: true, flat: [], glitch: [] });
  });
  it("passes a circle that closes on one scene and opens on the next", () => {
    const f = scan("iris", "for i, q in zip(range(56, 65), (175, 120, 75, 36, 0, 36, 75, 120, 175)): v[i] = np.where(r < q, v[i], 10)");
    expect(f).toMatchObject({ scan_works: true, flat: [], glitch: [] });
  });
  it("still finds a black frame, a wrong frame and an empty second", () => {
    expect(scan("black", "v[30] = 0").flat).toContain(30);
    expect(scan("wrong", "v[30] = 255 - v[29]").glitch).toContain(30);
    expect(scan("empty", "v[70:100] = 200").flat.length).toBeGreaterThan(24);
  });
  it("reports sound that is louder than it can be, and lets normal sound through", () => {
    const silent = path.join(dir, "sound.mp4");
    execFileSync(python!, ["-c", FILM("", silent)]);
    const problems = (name: string, extra: string): string[] => {
      const out = path.join(dir, `${name}.mp4`);
      const tone = `aevalsrc=0.22*sin(2*PI*440*t)${extra}:s=48000:d=4`;
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", silent, "-f", "lavfi", "-i", tone, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", out]);
      const text = execFileSync(python!, [path.join(KIT_DIR, "scripts/scan.py"), out, "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      return (JSON.parse(text) as { problems: string[] }).problems.filter((p) => /sound|loudness/.test(p)); // the made-up picture is not the point here
    };
    expect(problems("normal", "")).toEqual([]);
    expect(problems("clipped", "+2*between(t\\,2\\,2.03)*(2*gt(sin(2*PI*900*t)\\,0)-1)").join()).toContain("sound peaks at");
  });
});
