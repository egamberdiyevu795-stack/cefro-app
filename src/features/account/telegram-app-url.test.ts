import { describe, expect, it } from "vitest";
import { telegramAppUrl } from "./TelegramLoginButton";

describe("Telegram app link (14 Dec: phones open the app, not the t.me page)", () => {
  it("turns the bot's t.me login link into a tg:// link with the same start code", () => {
    expect(telegramAppUrl("https://t.me/Cefrobot?start=login_abc123")).toBe("tg://resolve?domain=Cefrobot&start=login_abc123");
  });
  it("refuses anything that is not a plain t.me bot link", () => {
    expect(telegramAppUrl("https://example.com/Cefrobot?start=x")).toBeNull();
    expect(telegramAppUrl("https://t.me/a/b?start=x")).toBeNull();
    expect(telegramAppUrl("not a url")).toBeNull();
  });
});
