import type { SeenAs, Visit } from "@lore/ai";
import type { LoginStatus } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { siteToWalk, walkClientSite } from "../engine/walk-site";

const LOGIN = { id: "L-1", url: "https://app.notes.test/login?next=/" };

function deps(status: LoginStatus, failed: SeenAs[] = []) {
  const visits: Visit[] = [];
  return {
    visits,
    loginStatus: async () => status,
    tour: async (input: { visits: readonly Visit[] }) => (visits.push(...input.visits), { notes: [], failed }),
  };
}

describe("siteToWalk", () => {
  it.each([
    ["junbi.study", "https://junbi.study/"],
    ["https://notes.test/app", "https://notes.test/app"],
    ["https://github.com/a/b", null],
    ["javascript:alert(1)", null],
    ["https://apps.apple.com/app/id1", null],
    ["https://me:secret@notes.test", null],
    ["", null],
    [null, null],
  ])("%s", (raw, want) => expect(siteToWalk(raw)).toBe(want));
});

describe("walkClientSite", () => {
  it("goes behind the sign-in first, then through the public site", async () => {
    const d = deps("validated");
    const out = await walkClientSite({ name: "Notes", siteUrl: "https://notes.test", login: LOGIN }, d);
    expect(d.visits).toEqual([{ startUrl: LOGIN.url, loginId: "L-1" }, { startUrl: "https://notes.test/", loginId: null }]);
    expect(out?.problem).toBeNull();
  });
  it.each([["failed", /Check the login/], ["needs_person", /asked for a code/], ["pending", /took too long/]] as const)("reads only public pages when the login is %s, and says so", async (status, says) => {
    const d = deps(status);
    const out = await walkClientSite({ name: "Notes", siteUrl: "https://notes.test", login: LOGIN }, d);
    expect(d.visits.map((v) => v.loginId)).toEqual([null]);
    expect(out?.problem).toMatch(says);
  });
  it("says when signing in worked but nothing behind it could be read", async () => {
    const out = await walkClientSite({ name: "Notes", siteUrl: null, login: LOGIN }, deps("validated", ["app"]));
    expect(out?.problem).toMatch(/could not walk through your live site/);
  });
  it("does not call a sign-in that failed an empty product", async () => {
    const d = { ...deps("validated"), tour: async () => ({ notes: [{ url: "https://notes.test/", title: "Home", seenAs: "public" as const, text: "x" }], failed: ["app" as const], isShutOut: true }) };
    const out = await walkClientSite({ name: "Notes", siteUrl: "https://notes.test", login: LOGIN }, d);
    expect(out?.problem).toMatch(/did not get past your sign-in.*Save the login again/);
  });
  it("still walks through the public site when the login cannot be checked", async () => {
    const d = { ...deps("validated"), loginStatus: () => Promise.reject(new Error("Atonom answered 404")) };
    const out = await walkClientSite({ name: "Notes", siteUrl: "https://notes.test", login: LOGIN }, d);
    expect(d.visits).toHaveLength(1);
    expect(out?.problem).toMatch(/could not check your demo login/);
  });
  it("does nothing without a site or a login", async () => {
    const d = deps("validated");
    expect(await walkClientSite({ name: "Notes", siteUrl: "https://github.com/a/b", login: null }, d)).toBeNull();
    expect(d.visits).toEqual([]);
  });
});
