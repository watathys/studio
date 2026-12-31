import { describe, expect, it } from "vitest";
import { isLaunched, launchSteps, type LaunchInput } from "./brand-launch";

const fresh: LaunchInput = { hasApprovedBrief: false, items: [], reportCount: 0 };

const states = (input: LaunchInput) => launchSteps(input).map((s) => `${s.id}:${s.state}`);
const current = (input: LaunchInput) => launchSteps(input).find((s) => s.state === "current")?.id;

describe("launchSteps", () => {
  it("starts with only the connection done and the brief as the next step", () => {
    expect(states(fresh)).toEqual(["connect:done", "brief:current", "ideas:waiting", "videos:waiting", "calendar:waiting", "report:waiting"]);
  });

  it("asks for a first approved idea once the brief is approved", () => {
    expect(current({ ...fresh, hasApprovedBrief: true, items: [{ status: "idea" }, { status: "saved" }, { status: "skipped" }] })).toBe("ideas");
  });

  it("asks for a finished video once an idea is approved", () => {
    expect(current({ ...fresh, hasApprovedBrief: true, items: [{ status: "scripting" }] })).toBe("videos");
    expect(current({ ...fresh, hasApprovedBrief: true, items: [{ status: "draft_ready" }] })).toBe("videos");
  });

  it("asks for a day once a video is finished", () => {
    expect(current({ ...fresh, hasApprovedBrief: true, items: [{ status: "finished" }] })).toBe("calendar");
  });

  it("calls a business launched once a video has a day, before its first report arrives", () => {
    const steps = launchSteps({ ...fresh, hasApprovedBrief: true, items: [{ status: "scheduled" }] });
    expect(isLaunched(steps)).toBe(true);
    expect(isLaunched(launchSteps(fresh))).toBe(false);
  });
});
