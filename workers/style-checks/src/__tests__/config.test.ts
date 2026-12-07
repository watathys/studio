import { describe, expect, it } from "vitest";
import { readConfig } from "../config";

describe("readConfig", () => {
  it("defaults to docker, with sane limits", () => {
    expect(readConfig([], {})).toMatchObject({ sandbox: "docker", image: "lore-style-sandbox", memory: "4g", cpus: 2, timeoutS: 600, pollS: 5, idleExitS: 0 });
  });
  it("reads the environment, and flags win", () => {
    const c = readConfig(["--poll", "9", "--worker-id", "w"], { STYLE_SANDBOX_IMAGE: "x", STYLE_SANDBOX_MEMORY: "8g", STYLE_SANDBOX_CPUS: "4", STYLE_SANDBOX_TIMEOUT_S: "120", STYLE_CHECKS_WORKER_ID: "env" });
    expect(c).toMatchObject({ image: "x", memory: "8g", cpus: 4, timeoutS: 120, pollS: 9, workerId: "w" });
  });
  it("refuses unsandboxed checks in production, unless explicitly allowed", () => {
    expect(() => readConfig([], { STYLE_SANDBOX: "none", NODE_ENV: "production" })).toThrow(/Refusing in production/);
    expect(readConfig([], { STYLE_SANDBOX: "none", NODE_ENV: "production", STYLE_SANDBOX_ALLOW_UNSAFE: "1" }).sandbox).toBe("none");
    expect(readConfig([], { STYLE_SANDBOX: "none" }).sandbox).toBe("none");
  });
  it("rejects nonsense", () => {
    expect(() => readConfig([], { STYLE_SANDBOX: "vm" })).toThrow(/style checker/);
    expect(() => readConfig([], { STYLE_SANDBOX_MEMORY: "lots" })).toThrow();
    expect(() => readConfig(["--poll", "x"], {})).toThrow(/whole number/);
  });
});
