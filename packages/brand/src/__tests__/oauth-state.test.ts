import { describe, expect, it } from "vitest";
import { brandOfState, newState } from "../publish/oauth-state";

const BRAND = "7f3b2a10-5c1d-4e8f-9a2b-0c1d2e3f4a5b";

describe("the state of a social sign-in", () => {
  it("gives the brand back when the browser that started it comes back", () => {
    const { state, cookie } = newState(BRAND);
    expect(brandOfState(cookie, state)).toBe(BRAND);
  });

  it("is different every time", () => {
    expect(newState(BRAND).state).not.toBe(newState(BRAND).state);
  });

  it("refuses a sign-in that was started in another browser", () => {
    expect(brandOfState(undefined, newState(BRAND).state)).toBeNull();
    expect(brandOfState(newState(BRAND).cookie, newState(BRAND).state)).toBeNull();
  });

  it("refuses a state that is missing, cut short or not plain text", () => {
    const { state, cookie } = newState(BRAND);
    expect(brandOfState(cookie, null)).toBeNull();
    expect(brandOfState(cookie, "")).toBeNull();
    expect(brandOfState(cookie, state.slice(1))).toBeNull();
    expect(brandOfState(cookie, "é".repeat(64))).toBeNull();
    expect(brandOfState(`.${BRAND}`, "")).toBeNull();
  });

  it("refuses a cookie without a real brand", () => {
    const { state } = newState(BRAND);
    expect(brandOfState(state, state)).toBeNull();
    expect(brandOfState(`${state}.not-a-brand`, state)).toBeNull();
  });
});
