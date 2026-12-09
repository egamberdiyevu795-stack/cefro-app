import { describe, expect, it } from "vitest";
import { readTelegramCallback, telegramCallbackUrl } from "./telegram-callback";

const login = "id=555&first_name=Aziza&username=aziza_k&auth_date=1796800000&hash=" + "a".repeat(64);

describe("Telegram redirect sign-in (9 Dec: data-auth-url instead of the eval-based data-onauth)", () => {
  it("builds the callback address with a safe next path and the state", () => {
    const url = new URL(telegramCallbackUrl("https://cefro-app.vercel.app", "/practice?x=1", "s1"));
    expect(url.origin + url.pathname).toBe("https://cefro-app.vercel.app/telegram/callback");
    expect(url.searchParams.get("next")).toBe("/practice?x=1");
    expect(url.searchParams.get("state")).toBe("s1");
    expect(new URL(telegramCallbackUrl("https://cefro-app.vercel.app", "https://evil.example", "s1")).searchParams.get("next")).toBe("/");
  });

  it("reads the signed fields when the state matches this browser's button", () => {
    const result = readTelegramCallback(`?next=%2Fdashboard&state=s1&${login}`, "s1");
    expect(result).toEqual({
      ok: true,
      next: "/dashboard",
      login: { id: "555", first_name: "Aziza", username: "aziza_k", auth_date: "1796800000", hash: "a".repeat(64) },
    });
  });

  it("refuses a link that did not start from this browser's button (missing or other state)", () => {
    expect(readTelegramCallback(`?next=%2Fdashboard&state=s1&${login}`, null)).toEqual({ ok: false, next: "/dashboard" });
    expect(readTelegramCallback(`?next=%2Fdashboard&state=other&${login}`, "s1").ok).toBe(false);
    expect(readTelegramCallback(`?next=%2Fdashboard&${login}`, "s1").ok).toBe(false);
  });

  it("refuses incomplete data and never sends the student to another site", () => {
    expect(readTelegramCallback("?state=s1&id=555", "s1").ok).toBe(false);
    expect(readTelegramCallback(`?next=%2F%2Fevil.example&state=s1&${login}`, "s1").next).toBe("/");
  });
});
