import { createHash, createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { telegramEmail, verifyTelegramLogin } from "./telegram-verify";

const TOKEN = "123456:TEST-bot-token";
const NOW = 1_765_300_000;

/** Signs widget data the way Telegram does (https://core.telegram.org/widgets/login#checking-authorization). */
function signed(data: Record<string, string | number>, token = TOKEN) {
  const check = Object.entries(data).map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const hash = createHmac("sha256", createHash("sha256").update(token).digest()).update(check).digest("hex");
  return { ...data, hash };
}

describe("verifyTelegramLogin", () => {
  it("accepts Telegram-signed data and returns the id, username and first name", () => {
    const result = verifyTelegramLogin(signed({ id: 987654321, first_name: "Aziza", username: "aziza_k", auth_date: NOW - 60 }), TOKEN, NOW);
    expect(result).toEqual({ ok: true, identity: { id: "987654321", username: "aziza_k", firstName: "Aziza" } });
  });

  it("refuses data changed after signing (another id), signed with another bot's token, or with no hash", () => {
    const good = signed({ id: 1, first_name: "A", auth_date: NOW });
    expect(verifyTelegramLogin({ ...good, id: 2 }, TOKEN, NOW)).toEqual({ ok: false, reason: "invalid" });
    expect(verifyTelegramLogin(signed({ id: 1, auth_date: NOW }, "999:other"), TOKEN, NOW)).toEqual({ ok: false, reason: "invalid" });
    expect(verifyTelegramLogin({ id: 1, auth_date: NOW }, TOKEN, NOW)).toEqual({ ok: false, reason: "invalid" });
    expect(verifyTelegramLogin(null, TOKEN, NOW)).toEqual({ ok: false, reason: "invalid" });
    expect(verifyTelegramLogin(good, "", NOW)).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuses a login older than a day (a captured login cannot be replayed later)", () => {
    expect(verifyTelegramLogin(signed({ id: 1, auth_date: NOW - 24 * 3600 - 1 }), TOKEN, NOW)).toEqual({ ok: false, reason: "expired" });
    expect(verifyTelegramLogin(signed({ id: 1, auth_date: NOW - 24 * 3600 + 5 }), TOKEN, NOW).ok).toBe(true);
  });

  it("gives Telegram-only accounts an email that can never receive mail", () => {
    expect(telegramEmail("42")).toBe("telegram-42@telegram.invalid");
  });
});
