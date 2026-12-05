import { describe, expect, it } from "vitest";
import { isAuthorisedWebhook, webhookSecretFor } from "./bot";

describe("Telegram webhook secret", () => {
  const token = "123456:ABC-test-token";
  it("accepts only the secret derived from the token", () => {
    expect(isAuthorisedWebhook(webhookSecretFor(token), token)).toBe(true);
    expect(isAuthorisedWebhook("wrong", token)).toBe(false);
    expect(isAuthorisedWebhook(null, token)).toBe(false);
  });
  it("refuses everything while the bot has no token", () => {
    expect(isAuthorisedWebhook(webhookSecretFor(token), undefined)).toBe(false);
  });
  it("is a header-safe string of fixed length", () => {
    expect(webhookSecretFor(token)).toMatch(/^[0-9a-f]{48}$/);
  });
});
