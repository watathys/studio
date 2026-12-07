import { describe, expect, it } from "vitest";
import { CHECK_COMMAND, directEnv, dockerArgs } from "../sandbox";

const cfg = { image: "lore-style-sandbox", memory: "4g", cpus: 2, user: "1001:1001", name: "lore-style-check-1" };
const args = dockerArgs(cfg, { inputDir: "/work/input", outputDir: "/work/output" });
const after = (flag: string) => args[args.indexOf(flag) + 1];

describe("dockerArgs", () => {
  it("has no network, a read-only root, no capabilities and no new privileges", () => {
    expect(after("--network")).toBe("none");
    expect(args).toContain("--read-only");
    expect(after("--cap-drop")).toBe("ALL");
    expect(after("--security-opt")).toBe("no-new-privileges");
  });
  it("bounds memory (and swap), CPUs and processes", () => {
    expect(after("--memory")).toBe("4g");
    expect(after("--memory-swap")).toBe("4g");
    expect(after("--cpus")).toBe("2");
    expect(Number(after("--pids-limit"))).toBeGreaterThan(0);
  });
  it("runs as the given non-root user", () => {
    expect(after("--user")).toBe("1001:1001");
    expect(after("--user")).not.toMatch(/^0(:|$)/);
  });
  it("mounts the pack read-only and one writable output folder, nothing else", () => {
    const mounts = args.filter((_, i) => args[i - 1] === "-v");
    expect(mounts).toEqual(["/work/input:/input:ro", "/work/output:/output:rw"]);
  });
  it("is never privileged, never on the host network, never given the docker socket or the worker's environment", () => {
    const text = args.join(" ");
    expect(text).not.toMatch(/--privileged|--network host|docker\.sock|--env-file|--pid[ =]|--ipc|--device/);
    const envs = args.filter((_, i) => args[i - 1] === "-e");
    expect(envs.every((e) => /^(HOME|RENDER_GL|STYLE_SANDBOX)=/.test(e))).toBe(true);
  });
  it("runs the check on the mounted folders, with the image just before the command", () => {
    expect(args.slice(args.indexOf("lore-style-sandbox"))).toEqual(["lore-style-sandbox", ...CHECK_COMMAND]);
    expect(CHECK_COMMAND).toEqual(expect.arrayContaining(["--src", "/input", "--out", "/output"]));
  });
  it("names the container so a timeout can kill exactly it", () => {
    expect(after("--name")).toBe("lore-style-check-1");
    expect(args).toContain("--rm");
  });
});

describe("directEnv", () => {
  it("passes a PATH and a scratch HOME, and none of the worker's secrets", () => {
    const env = directEnv(
      { PATH: "/bin", HOME: "/Users/me", SUPABASE_SERVICE_ROLE_KEY: "secret", ANTHROPIC_API_KEY: "secret", STRIPE_SECRET_KEY: "secret", RENDER_CHROME_PATH: "/chrome" },
      "/tmp/home",
    );
    expect(env).toEqual({ PATH: "/bin", HOME: "/tmp/home", TMPDIR: "/tmp/home", RENDER_CHROME_PATH: "/chrome", STYLE_SANDBOX: "none" });
    expect(JSON.stringify(env)).not.toContain("secret");
  });
});
