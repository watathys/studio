import { describe, expect, it } from "vitest";
import { nameFromSource, parseBrandSource } from "./brand-source";

describe("parseBrandSource", () => {
  it("reads GitHub links in the shapes people paste", () => {
    for (const input of [
      "https://github.com/watathys/cramcast",
      "github.com/watathys/cramcast",
      "https://github.com/watathys/cramcast.git",
      "https://github.com/watathys/cramcast/tree/main/src",
      "  http://www.github.com/watathys/cramcast/  ",
      "git@github.com:watathys/cramcast.git",
    ]) expect(parseBrandSource(input), input).toEqual({ kind: "github", repo: "watathys/cramcast" });
  });

  it("reads a website, adding https when it is missing", () => {
    expect(parseBrandSource("junbi.study")).toEqual({ kind: "website", url: "https://junbi.study/" });
    expect(parseBrandSource("https://kazzisoda.com/pricing")).toEqual({ kind: "website", url: "https://kazzisoda.com/pricing" });
  });

  it("refuses things that are neither", () => {
    for (const input of ["", "   ", "hello", "github.com/watathys", "javascript:alert(1)", "ftp://x.com", "http://localhost:3000", "https://192.168.0.1"])
      expect(parseBrandSource(input), input).toBeNull();
  });
});

describe("nameFromSource", () => {
  it("guesses a readable name", () => {
    expect(nameFromSource({ kind: "github", repo: "watathys/cramcast" })).toBe("Cramcast");
    expect(nameFromSource({ kind: "github", repo: "acme/kazzi-soda_app" })).toBe("Kazzi Soda App");
    expect(nameFromSource({ kind: "website", url: "https://www.junbi.study/" })).toBe("Junbi");
  });
});
