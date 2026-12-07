import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./safe-redirect";

describe("safeRedirectPath", () => {
  it("keeps local paths", () => {
    expect(safeRedirectPath("/app/projects?x=1")).toBe("/app/projects?x=1");
  });

  it.each([null, undefined, "", "https://evil.com", "//evil.com", "/\\evil.com", "app", "/a\nb"])(
    "falls back for %j",
    (input) => {
      expect(safeRedirectPath(input as string | null | undefined)).toBe("/app");
    },
  );
});
