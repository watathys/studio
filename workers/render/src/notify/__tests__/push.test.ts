import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as webPushModule from "web-push";
import { webPusher } from "../push";

const webpush = ((webPushModule as unknown as { default?: typeof webPushModule }).default ?? webPushModule) as typeof webPushModule;

// A real browser subscription is an endpoint plus a P-256 public key and a 16-byte secret. Make one, and a fake push service.
const b64url = (b: Buffer) => b.toString("base64url");
const ecdh = crypto.createECDH("prime256v1");
ecdh.generateKeys();
const target = (endpoint: string) => ({ endpoint, p256dh: b64url(ecdh.getPublicKey()), auth: b64url(crypto.randomBytes(16)) });

let server: https.Server;
let base: string;
let status = 201;
const seen: { path: string; headers: http.IncomingHttpHeaders; bytes: number }[] = [];

beforeAll(async () => {
  // web-push talks https only: a throwaway self-signed certificate for the fake push service.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "push-cert-"));
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", path.join(dir, "k.pem"), "-out", path.join(dir, "c.pem"), "-days", "1", "-subj", "/CN=127.0.0.1"], { stdio: "ignore" });
  (https.globalAgent.options as { rejectUnauthorized?: boolean }).rejectUnauthorized = false;
  server = https.createServer({ key: fs.readFileSync(path.join(dir, "k.pem")), cert: fs.readFileSync(path.join(dir, "c.pem")) }, (req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      seen.push({ path: req.url ?? "", headers: req.headers, bytes: Buffer.concat(chunks).length });
      res.statusCode = status;
      res.end();
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `https://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  (https.globalAgent.options as { rejectUnauthorized?: boolean }).rejectUnauthorized = undefined;
  server.close();
});

describe("webPusher", () => {
  const keys = webpush.generateVAPIDKeys();
  const pusher = () => webPusher({ publicKey: keys.publicKey, privateKey: keys.privateKey, subject: "mailto:ops@lore.studio" });

  it("sends an encrypted, VAPID-signed message", async () => {
    status = 201;
    expect(await pusher().send(target(`${base}/ok`), { title: "t", body: "b", url: "https://x/y" })).toBe("sent");
    const req = seen.at(-1)!;
    expect(req.headers["content-encoding"]).toBe("aes128gcm");
    expect(req.headers.authorization).toMatch(/^vapid t=.+, k=.+/);
    expect(req.bytes).toBeGreaterThan(100);
  });

  it("says `gone` when the browser has unsubscribed (404 or 410)", async () => {
    status = 410;
    expect(await pusher().send(target(`${base}/gone`), { title: "t", body: "b", url: "u" })).toBe("gone");
    status = 404;
    expect(await pusher().send(target(`${base}/gone`), { title: "t", body: "b", url: "u" })).toBe("gone");
  });

  it("throws on other errors", async () => {
    status = 500;
    await expect(pusher().send(target(`${base}/err`), { title: "t", body: "b", url: "u" })).rejects.toThrow();
  });
});
