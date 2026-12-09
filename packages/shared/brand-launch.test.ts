import { describe, expect, it } from "vitest";
import { isLaunched, launchSteps, type LaunchInput } from "./brand-launch";

const fresh: LaunchInput = {
  brand: { style_version_id: null, social_account_id: null, auto_post: false },
  hasApprovedBrief: false,
  items: [],
  reportCount: 0,
};

const states = (input: LaunchInput) => launchSteps(input).map((s) => `${s.id}:${s.state}`);

describe("launchSteps", () => {
  it("starts with only the connection done and the brief as the next step", () => {
    expect(states(fresh)).toEqual([
      "connect:done",
      "brief:current",
      "calendar:waiting",
      "videos:waiting",
      "posting:waiting",
      "report:waiting",
    ]);
  });

  it("moves to the calendar once the brief is approved", () => {
    expect(launchSteps({ ...fresh, hasApprovedBrief: true }).find((s) => s.state === "current")?.id).toBe("calendar");
  });

  it("does not count a calendar of only dropped ideas as planned", () => {
    const steps = launchSteps({ ...fresh, hasApprovedBrief: true, items: [{ status: "skipped" }] });
    expect(steps.find((s) => s.id === "calendar")?.state).toBe("current");
  });

  it("asks for videos once ideas are on the calendar", () => {
    const steps = launchSteps({ ...fresh, hasApprovedBrief: true, items: [{ status: "idea" }] });
    expect(steps.find((s) => s.state === "current")?.id).toBe("videos");
  });

  it("treats posting as set up when an account is connected and auto-post is on", () => {
    const steps = launchSteps({
      ...fresh,
      brand: { style_version_id: "s", social_account_id: "a", auto_post: true },
      hasApprovedBrief: true,
      items: [{ status: "in_review" }],
    });
    expect(steps.find((s) => s.id === "posting")?.state).toBe("done");
    expect(steps.find((s) => s.state === "current")?.id).toBe("report");
  });

  it("treats a posted video as posting done even without auto-post", () => {
    const steps = launchSteps({ ...fresh, hasApprovedBrief: true, items: [{ status: "posted" }] });
    expect(steps.find((s) => s.id === "posting")?.state).toBe("done");
  });

  it("calls a business launched before its first report arrives", () => {
    const steps = launchSteps({ ...fresh, hasApprovedBrief: true, items: [{ status: "posted" }] });
    expect(isLaunched(steps)).toBe(true);
    expect(isLaunched(launchSteps(fresh))).toBe(false);
  });
});
