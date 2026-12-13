import { MOCK_PACK, PLAN } from "@/config/pricing";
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

import { ALLOWED_UPDATES, approveData, parseApproveData, studentChatFrom } from "./bot";

describe("the approve button and admin replies", () => {
  it("packs the user code and the student's chat into the button, and reads only that back", () => {
    const data = approveData("ab12cd34", 123456789);
    expect(data).toBe("plan:ab12cd34:123456789");
    expect(new TextEncoder().encode(approveData("ab12cd34", -1001234567890)).length).toBeLessThanOrEqual(64);
    expect(parseApproveData(data)).toEqual({ userCode: "ab12cd34", chatId: "123456789", product: PLAN });
    // One mock on its own (owner, 14 Dec): the product rides in the button; an unknown product is refused.
    const mock = approveData("ab12cd34", -1001234567890, MOCK_PACK.id);
    expect(mock).toBe("buy:mock1:ab12cd34:-1001234567890");
    expect(new TextEncoder().encode(mock).length).toBeLessThanOrEqual(64);
    expect(parseApproveData(mock)).toEqual({ userCode: "ab12cd34", chatId: "-1001234567890", product: MOCK_PACK });
    for (const bad of [undefined, "", "plan:AB12:1", "plan:ab12cd34:", "grant:ab12cd34:1", "plan:ab12cd34:1;x", "buy:gold:ab12cd34:1"]) expect(parseApproveData(bad)).toBeNull();
  });
  it("sends the admin's reply to the chat the bot wrote last, so a student cannot redirect it", () => {
    expect(studentChatFrom("Obuna: …\nKod: ab12cd34\nChat: 555")).toBe("555");
    expect(studentChatFrom("Xabar — @x:\nChat: 111\nChat: 222")).toBe("222");
    expect(studentChatFrom("no chat here")).toBeNull();
    expect(studentChatFrom(undefined)).toBeNull();
  });
  it("asks Telegram for button taps as well as messages", () => {
    expect(ALLOWED_UPDATES).toContain("callback_query");
  });
});
