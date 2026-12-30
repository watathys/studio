import { describe, expect, it } from "vitest";
import { getAiEnv, getCreditValueEnv, getStyleChecksEnv, getSupabaseServerEnv } from "./env";

describe("env", () => {
  it("accepts a complete Supabase group", () => {
    const env = getSupabaseServerEnv({
      SUPABASE_URL: "https://abc.supabase.co",
      SUPABASE_ANON_KEY: "anon",
      SUPABASE_SERVICE_ROLE_KEY: "service",
    });
    expect(env.SUPABASE_URL).toBe("https://abc.supabase.co");
  });

  it("names missing variables but never leaks values", () => {
    expect(() => getAiEnv({ ANTHROPIC_API_KEY: "sk-secret", ELEVENLABS_API_KEY: "" })).toThrowError(
      /ELEVENLABS_API_KEY/,
    );
    try {
      getAiEnv({ ANTHROPIC_API_KEY: "sk-secret", ELEVENLABS_API_KEY: "" });
    } catch (e) {
      expect(String(e)).not.toContain("sk-secret");
    }
  });

  it("has no default credit value: it is a pricing decision", () => {
    expect(() => getCreditValueEnv({})).toThrowError(/CREDIT_VALUE_CENTS/);
    expect(() => getCreditValueEnv({ CREDIT_VALUE_CENTS: "" })).toThrowError(/CREDIT_VALUE_CENTS/);
    expect(getCreditValueEnv({ CREDIT_VALUE_CENTS: "12" }).CREDIT_VALUE_CENTS).toBe(12);
  });

  it("runs the style checker in Docker unless told otherwise", () => {
    const env = getStyleChecksEnv({ STYLE_SANDBOX: "", STYLE_SANDBOX_MEMORY: "" });
    expect(env).toMatchObject({ STYLE_SANDBOX: "docker", STYLE_SANDBOX_IMAGE: "lore-style-sandbox", STYLE_SANDBOX_MEMORY: "4g", STYLE_SANDBOX_CPUS: 2 });
    expect(() => getStyleChecksEnv({ STYLE_SANDBOX: "vm" })).toThrow();
    expect(() => getStyleChecksEnv({ STYLE_SANDBOX_MEMORY: "lots" })).toThrow();
  });

  it("needs only the secret key for payouts, and the webhook secret only for the webhook", async () => {
    const { getStripeSecretEnv, getStripeWebhookEnv, getAppUrlEnv } = await import("./env");
    expect(getStripeSecretEnv({ STRIPE_SECRET_KEY: "sk_test_x" })).toEqual({ STRIPE_SECRET_KEY: "sk_test_x" });
    expect(() => getStripeWebhookEnv({ STRIPE_SECRET_KEY: "sk_test_x" })).toThrow(/STRIPE_WEBHOOK_SECRET/);
    expect(() => getAppUrlEnv({ APP_URL: "lore.studio" })).toThrow(/APP_URL/);
    expect(getAppUrlEnv({ APP_URL: "https://lore.studio" }).APP_URL).toBe("https://lore.studio");
  });
  it("accepts the GitHub App key as a PEM or on one line", async () => {
    const { getGithubAppEnv } = await import("./env");
    const base = {
      GITHUB_APP_ID: "1",
      GITHUB_APP_CLIENT_ID: "Iv1.x",
      GITHUB_APP_CLIENT_SECRET: "s",
      GITHUB_APP_SLUG: "lore",
      GITHUB_STATE_SECRET: "x".repeat(32),
    };
    const oneLine = getGithubAppEnv({ ...base, GITHUB_APP_PRIVATE_KEY: "-----BEGIN-----\\nabc\\n-----END-----" });
    expect(oneLine.GITHUB_APP_PRIVATE_KEY).toBe("-----BEGIN-----\nabc\n-----END-----");
    expect(() => getGithubAppEnv({ ...base, GITHUB_APP_PRIVATE_KEY: "k", GITHUB_STATE_SECRET: "short" })).toThrow(/GITHUB_STATE_SECRET/);
  });

  it("never posts for real unless asked to", async () => {
    const { getPublishEnv } = await import("./env");
    expect(getPublishEnv({})).toEqual({ PUBLISH_ADAPTER: "dry-run", INSTAGRAM_API_VERSION: "v26.0" });
    expect(getPublishEnv({ PUBLISH_ADAPTER: "live" }).PUBLISH_ADAPTER).toBe("live");
    expect(getPublishEnv({ PUBLISH_ADAPTER: "instagram" }).PUBLISH_ADAPTER).toBe("live"); // its old name
    expect(() => getPublishEnv({ PUBLISH_ADAPTER: "yes" })).toThrow(/PUBLISH_ADAPTER/);
    expect(() => getPublishEnv({ INSTAGRAM_API_VERSION: "26" })).toThrow(/INSTAGRAM_API_VERSION/);
  });
});
