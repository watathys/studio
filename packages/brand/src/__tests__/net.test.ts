import http from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { isPublicIp } from "../net/ip";
import { fetchPublicPage, nodeRequester, parsePublicUrl, resolvePublic, SourceError, type Requester, type Resolver } from "../net/public-fetch";

describe("isPublicIp", () => {
  it.each(["8.8.8.8", "1.1.1.1", "93.184.216.34", "2606:4700:4700::1111", "2a00:1450:4001:81b::200e"])("allows %s", (ip) => {
    expect(isPublicIp(ip)).toBe(true);
  });
  it.each([
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
    "224.0.0.1", "255.255.255.255", "198.18.0.1",
    "::1", "::", "fe80::1", "fc00::1", "fd12:3456::1", "ff02::1", "2001:db8::1",
    "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:169.254.169.254", "64:ff9b::a00:1", "2002:7f00:1::",
    "not an ip", "999.1.1.1", "",
  ])("blocks %s", (ip) => {
    expect(isPublicIp(ip)).toBe(false);
  });
  it("allows addresses just outside a blocked range", () => {
    expect(isPublicIp("172.32.0.1")).toBe(true);
    expect(isPublicIp("172.15.255.255")).toBe(true);
    expect(isPublicIp("100.128.0.1")).toBe(true);
    expect(isPublicIp("::ffff:8.8.8.8")).toBe(true);
  });
});

describe("parsePublicUrl", () => {
  it("takes plain web addresses", () => {
    expect(parsePublicUrl(" https://homesodabar.com/ ").host).toBe("homesodabar.com");
  });
  it.each(["ftp://x.com", "file:///etc/passwd", "javascript:alert(1)", "https://user:pw@x.com", "http://x.com:8080", "https://x.com:22", "nope", ""])(
    "refuses %s",
    (u) => {
      expect(() => parsePublicUrl(u)).toThrow(SourceError);
    },
  );
});

const publicDns: Resolver = async () => [{ address: "93.184.216.34", family: 4 }];

describe("resolvePublic", () => {
  it("refuses a name that resolves to a private address, even if another answer is public", async () => {
    const mixed: Resolver = async () => [{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.5", family: 4 }];
    await expect(resolvePublic("evil.example", mixed)).rejects.toThrow(/public internet/);
  });
  it("refuses literal private addresses without asking DNS", async () => {
    const never: Resolver = async () => {
      throw new Error("asked DNS");
    };
    await expect(resolvePublic("127.0.0.1", never)).rejects.toThrow(/public internet/);
    await expect(resolvePublic("[::1]", never)).rejects.toThrow(/public internet/);
  });
  it("says so when the name does not exist", async () => {
    const none: Resolver = async () => {
      throw new Error("ENOTFOUND");
    };
    await expect(resolvePublic("nope.example", none)).rejects.toThrow(/could not find/);
  });
});

const respond = (map: Record<string, { status?: number; headers?: Record<string, string>; body?: string }>): Requester =>
  async (url) => {
    const r = map[url.toString()];
    if (!r) throw new SourceError("no such page");
    return { status: r.status ?? 200, headers: { "content-type": "text/html", ...r.headers }, body: r.body ?? "" };
  };

describe("fetchPublicPage", () => {
  it("follows a redirect and returns the final address", async () => {
    const page = await fetchPublicPage("http://a.example/", {
      resolve: publicDns,
      request: respond({
        "http://a.example/": { status: 301, headers: { location: "https://a.example/home" } },
        "https://a.example/home": { body: "<p>hi</p>" },
      }),
    });
    expect(page).toMatchObject({ url: "https://a.example/home", body: "<p>hi</p>" });
  });

  it("refuses a redirect to a private address (the metadata service)", async () => {
    await expect(
      fetchPublicPage("https://a.example/", {
        resolve: publicDns,
        request: respond({ "https://a.example/": { status: 302, headers: { location: "http://169.254.169.254/latest/meta-data" } } }),
      }),
    ).rejects.toThrow(/public internet/);
  });

  it("refuses a redirect to a name that resolves privately", async () => {
    const dns: Resolver = async (h) => (h === "internal.example" ? [{ address: "10.0.0.1", family: 4 }] : [{ address: "93.184.216.34", family: 4 }]);
    await expect(
      fetchPublicPage("https://a.example/", {
        resolve: dns,
        request: respond({ "https://a.example/": { status: 302, headers: { location: "https://internal.example/" } } }),
      }),
    ).rejects.toThrow(/public internet/);
  });

  it("stops redirect loops", async () => {
    await expect(
      fetchPublicPage("https://a.example/", {
        resolve: publicDns,
        request: respond({ "https://a.example/": { status: 302, headers: { location: "https://a.example/" } } }),
      }),
    ).rejects.toThrow(/too many times/);
  });

  it("reports errors and non-pages plainly", async () => {
    await expect(
      fetchPublicPage("https://a.example/", { resolve: publicDns, request: respond({ "https://a.example/": { status: 500 } }) }),
    ).rejects.toThrow(/error \(500\)/);
    await expect(
      fetchPublicPage("https://a.example/", {
        resolve: publicDns,
        request: respond({ "https://a.example/": { headers: { "content-type": "application/pdf" } } }),
      }),
    ).rejects.toThrow(/not a web page/);
  });

  it("really refuses to connect to a server on this machine", async () => {
    let hit = false;
    const server = http.createServer((_, res) => {
      hit = true;
      res.end("secret");
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const port = (server.address() as AddressInfo).port;
    try {
      // Port 80/443 only, so use a name that resolves to loopback on the standard port: the lookup must refuse it.
      await expect(fetchPublicPage(`http://localhost:${port}/`)).rejects.toThrow(SourceError);
      await expect(fetchPublicPage("http://localhost/")).rejects.toThrow(/public internet/);
      await expect(fetchPublicPage("http://127.0.0.1/")).rejects.toThrow(/public internet/);
    } finally {
      server.close();
    }
    expect(hit).toBe(false);
  });
});

describe("nodeRequester", () => {
  it("checks the address in the same lookup it connects with, so a name cannot change its answer after the check", async () => {
    // "rebind.example" answers with loopback, as it would after a rebinding attack. If the lookup did not refuse it,
    // the error would be "could not connect" (nothing listens on port 80 here), not "public internet".
    const rebinding: Resolver = async () => [{ address: "127.0.0.1", family: 4 }];
    await expect(nodeRequester(new URL("http://rebind.example/"), rebinding, { maxBytes: 1000, timeoutMs: 2000 })).rejects.toThrow(/public internet/);
  });
});
