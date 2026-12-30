import { describe, expect, it } from "vitest";
import { DemoLoginSchema } from "./site-clip";

const login = (login_url: string, over = {}) => DemoLoginSchema.safeParse({ login_url, username: "demo", password: " spaces matter ", ...over });

describe("a demo login", () => {
  it("takes an address with or without https, and leaves the password as typed", () => {
    expect(login("notes.app/login").data).toEqual({ login_url: "https://notes.app/login", username: "demo", password: " spaces matter " });
    expect(login("https://www.notes.co.uk/login?next=/").success).toBe(true);
  });
  it.each(["http://notes.app", "https://localhost/login", "https://10.0.0.1/", "https://a:b@notes.app/", "javascript:alert(1)", "", "not an address"])("refuses %s", (url) => {
    expect(login(url).success).toBe(false);
  });
  it("needs a username and a password", () => {
    expect(login("https://notes.app", { username: " " }).success).toBe(false);
    expect(login("https://notes.app", { password: "" }).success).toBe(false);
  });
});
