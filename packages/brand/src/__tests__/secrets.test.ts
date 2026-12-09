import { describe, expect, it } from "vitest";
import { isSensitivePath, isTemplateReadme, redactSecrets } from "../sources/secrets";

describe("isSensitivePath", () => {
  it("flags key, env and credential files anywhere in the repo", () => {
    for (const p of [
      ".env",
      ".env.local",
      "apps/web/.env.production",
      "AuthKey_N2FB7Z4HRY.p8",
      "certs/server.pem",
      "ios/dist.p12",
      "keys/id_rsa",
      "keys/id_ed25519.pub",
      "android/app/release.keystore",
      "android/app/upload.jks",
      "config/credentials.json",
      "gcp/service-account-prod.json",
      "secrets.yaml",
      "deploy/secrets/api.txt",
      ".npmrc",
      "ssl/private.key",
    ]) expect(isSensitivePath(p), p).toBe(true);
  });

  it("leaves ordinary files alone", () => {
    for (const p of [".env.example", "README.md", "docs/keyboard-shortcuts.md", "src/keys.ts", "src/lib/secret-santa.tsx", "package.json", "index.html"])
      expect(isSensitivePath(p), p).toBe(false);
  });
});

describe("redactSecrets", () => {
  it("removes well-known key shapes and counts them", () => {
    const text = [
      "-----BEGIN PRIVATE KEY-----\nMIGTAgEAMBMGByqGSM49\n-----END PRIVATE KEY-----",
      "aws AKIAIOSFODNN7EXAMPLE",
      "gh ghp_aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789",
      "stripe sk_live_51HxYzABCDEFGHIJKLMNOPQRS",
      "anthropic sk-ant-api03-abcdefghijklmnopqrstuvwxyz012345",
      "google AIzaSyA1234567890abcdefghijklmnopqrstuv",
      "slack xoxb-123456789012-abcdefghijklmnop",
      "jwt eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2lnbmF0dXJlc2lnbmF0dXJl",
    ].join("\n");
    const out = redactSecrets(text);
    expect(out.count).toBe(8);
    for (const leak of ["MIGTAgEA", "AKIAIOSF", "ghp_aBc", "sk_live_51", "sk-ant-api03", "AIzaSyA", "xoxb-1234", "eyJhbGci"]) expect(out.text).not.toContain(leak);
    expect(out.text).toContain("[removed secret]");
  });

  it("does not touch normal prose", () => {
    const text = "Junbi turns your Quizlets into podcasts. Use the key shortcut sk to skip.";
    expect(redactSecrets(text)).toEqual({ text, count: 0 });
  });
});

describe("isTemplateReadme", () => {
  it("spots starter-template READMEs that say nothing about the product", () => {
    expect(isTemplateReadme("# Welcome to your Lovable project\n\n## Project info")).toBe(true);
    expect(isTemplateReadme("This is a [Next.js](https://nextjs.org) project bootstrapped with `create-next-app`.")).toBe(true);
    expect(isTemplateReadme("This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).")).toBe(true);
    expect(isTemplateReadme("# React + TypeScript + Vite\n\nThis template provides a minimal setup")).toBe(true);
  });

  it("keeps a real README", () => {
    expect(isTemplateReadme("# Junbi\nStudy tools for college students.")).toBe(false);
  });
});
