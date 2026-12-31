import { describe, expect, it } from "vitest";
import { claudeSettings, probeScript, rendererRules } from "../box";
import { claudeEnv, parseRun, UsageLimitError } from "../claude";
import { filmConfig, filmPaths, sourcePath } from "../paths";

const ID = "20cbedc7-2d49-4595-bc20-0a9bbe7e7630";

describe("the locked folder", () => {
  it("lets the renderer write in the film's folder only, and shuts the internet", () => {
    const rules = rendererRules("/f/work", ["/f/tools"], "/Users/me");
    expect(rules).toContain('(deny file-read* (subpath "/Users/me"))');
    expect(rules).toContain('(allow file-read* (subpath "/f/work") (subpath "/f/tools"))');
    expect(rules).toContain('(allow file-write* (subpath "/f/work")');
    expect(rules).not.toContain('(allow file-write* (subpath "/f/tools")');
    expect(rules).toContain("(deny network-outbound)");
    expect(rules.indexOf("(deny file-write*)")).toBeLessThan(rules.indexOf("(allow file-write*"));
  });

  it("refuses a folder name that could change the rules", () => {
    expect(() => rendererRules('/f/"(allow default)', [], "/Users/me")).toThrow("cannot be used");
  });

  it("never lets Claude leave the sandbox, and has no website open", () => {
    const { sandbox, permissions } = claudeSettings("/f/work", ["/f/tools"], "/s", "/Users/me");
    expect(sandbox).toMatchObject({ enabled: true, failIfUnavailable: true, allowUnsandboxedCommands: false, network: { allowedDomains: [] } });
    expect(sandbox.filesystem).toEqual({ allowWrite: ["/f/work"], denyRead: ["/Users/me"], allowRead: ["/f/work", "/f/tools", "/s"] });
    expect(permissions.defaultMode).toBe("dontAsk");
    expect(permissions.allow).toContain("Edit(//f/work/**)");
    expect(permissions.allow).not.toContain("Edit(//f/tools/**)");
  });

  it("tries the three ways out", () => {
    expect(probeScript("/out", "/home/file")).toMatch(/\/out[\s\S]*\/home\/file[\s\S]*curl/);
  });
});

describe("claudeEnv", () => {
  it("passes on none of the worker's keys", () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "secret";
    const env = claudeEnv({ apiKey: null, configDir: null }, "/tools/python/bin/python");
    expect(JSON.stringify(env)).not.toContain("secret");
    expect(env).not.toHaveProperty("ANTHROPIC_API_KEY");
    expect(env.PATH?.startsWith("/tools/python/bin:")).toBe(true);
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });
  it("uses its own key and login when there are some", () => {
    expect(claudeEnv({ apiKey: "k", configDir: "/c" }, "/p/python")).toMatchObject({ ANTHROPIC_API_KEY: "k", CLAUDE_CONFIG_DIR: "/c" });
  });
});

describe("parseRun", () => {
  it("reads the last result among other output", () => {
    const out = `a warning\n${JSON.stringify({ type: "result", is_error: false, total_cost_usd: 5.2, num_turns: 80, duration_ms: 120_000 })}\n`;
    expect(parseRun(out)).toEqual({ costUsd: 5.2, turns: 80, minutes: 2 });
  });
  it("tells a used-up login from any other failure", () => {
    const failed = (result: string) => () => parseRun(JSON.stringify({ type: "result", is_error: true, result }));
    expect(failed("You've hit your session limit")).toThrow(UsageLimitError);
    expect(failed("Something broke")).toThrow("Claude stopped early: Something broke");
    expect(() => parseRun("killed")).toThrow("without finishing");
  });
});

describe("paths", () => {
  it("keeps a project in its own folder, and refuses anything that is not an id", () => {
    const config = filmConfig({ FILM_DIR: "/films" });
    expect(filmPaths(config, ID).work).toBe(`/films/${ID}/work`);
    expect(() => filmPaths(config, "../../etc")).toThrow("bad project id");
    expect(sourcePath(ID, 3)).toBe(`${ID}/film/v3.tgz`);
  });
  it("has defaults, and takes settings", () => {
    expect(filmConfig({})).toMatchObject({ model: "sonnet", secondLook: false, apiKey: null, program: null });
    expect(filmConfig({ FILM_WAY: "opus" })).toMatchObject({ model: "opus", secondLook: true });
    expect(filmConfig({ FILM_WAY: "opus", FILM_MODEL: "claude-opus-5-6" })).toMatchObject({ model: "claude-opus-5-6", secondLook: true });
    expect(filmConfig({ FILM_MODEL: "haiku", FILM_ANTHROPIC_API_KEY: "k", FILM_CLAUDE_PATH: "/c" })).toMatchObject({ model: "haiku", secondLook: false, apiKey: "k", program: "/c" });
  });
});
