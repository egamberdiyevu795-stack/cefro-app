import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.TELEGRAM_LOGIN = "on";
  process.env.TELEGRAM_BOT_TOKEN = "123456:TEST-bot-login";
  process.env.APP_URL = "http://localhost";
});
vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { eq } from "drizzle-orm";
import { GET } from "@/app/api/auth/[...all]/route";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { authVerifications, users } from "@/server/db/schema";
import { resetAuthLimitersForTesting } from "@/server/auth/auth-limits";
import { authRequest, signUp } from "../../../test/auth-helpers";
import { SESSION_COOKIE, applySetCookies, jar } from "../../../test/next-headers-mock";
import { TELEGRAM_COPY, handleUpdate } from "./bot";
import { LOGIN_COOKIE, createLoginRequest, findOpenLoginRequest, loginFinishIdentifier } from "./bot-login";

// Owner, 13 Dec: ~55 students tapped "Telegram orqali kirish" from Dec 10 to 13 and none got in. A reload while the student was
// in Telegram lost the request; a sign-in only finished in the tab that started it. These keep both fixed.

let db: Db;
let ip = 0;
const freshIp = () => `10.9.0.${++ip}`;
type Sent = { chat_id: unknown; text: unknown; reply_markup?: { inline_keyboard: { text: string; url: string }[][] } };
const sent: Sent[] = [];

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
  resetAuthLimitersForTesting();
  sent.length = 0;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (String(url).includes("/sendMessage")) sent.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  });
});
afterEach(() => {
  setDbForTesting(undefined);
  vi.unstubAllGlobals();
});

const pressStart = (id: string, from = { id: 777, username: "aziza_k", first_name: "Aziza" }) =>
  handleUpdate({ message: { message_id: 1, chat: { id: from.id, type: "private" }, from, text: `/start login_${id}` } });

async function start(body: Record<string, unknown> = {}) {
  const response = await authRequest("/telegram-bot/start", body, { ip: freshIp() });
  expect(response.status).toBe(200);
  applySetCookies(response);
  return (await response.json()) as { id: string; url: string; reused?: boolean };
}

function openButton(url: string, cookie?: string) {
  const path = new URL(url);
  const headers: Record<string, string> = { "x-forwarded-for": freshIp() };
  if (cookie) headers.cookie = cookie;
  return GET(new Request(`http://localhost${path.pathname}${path.search}`, { headers }));
}

const sessionCookie = (response: Response) => response.headers.getSetCookie().find((c) => c.startsWith(SESSION_COOKIE));

describe("15 Dec: Telegram already on a second, bare account", () => {
  async function telegramAccountInTelegramsBrowser() {
    const { id } = await start();
    await pressStart(id);
    jar.clear();
    const opened = await openButton(sent.at(-1)!.reply_markup!.inline_keyboard[0][0].url, "");
    expect(sessionCookie(opened)).toBeTruthy();
    jar.clear();
    return (await db.select().from(users).where(eq(users.telegramId, "777")).get())!;
  }

  it("moves Telegram and the lessons done there to the account signed in here", async () => {
    const bare = await telegramAccountInTelegramsBrowser();
    await db.update(users).set({ lessonProgress: JSON.stringify({ done: { "speaking-intro": 1_700_000_000_000 }, resume: {} }) }).where(eq(users.id, bare.id)).run();
    expect((await signUp("aziza@mail.uz")).status).toBe(200);
    const { id } = await start();
    await pressStart(id);
    const claimed = await authRequest("/telegram-bot/claim", { id }, { ip: freshIp() });
    expect(claimed.status).toBe(200);
    const main = (await db.select().from(users).where(eq(users.email, "aziza@mail.uz")).get())!;
    expect(main.telegramId).toBe("777");
    expect(JSON.parse(main.lessonProgress!).done["speaking-intro"]).toBe(1_700_000_000_000);
    expect((await db.select().from(users).where(eq(users.id, bare.id)).get())).toMatchObject({ telegramId: null, mergedIntoUserId: main.id });
  });

  it("an account with anything paid or granted keeps its Telegram: sign in with that one", async () => {
    const other = await telegramAccountInTelegramsBrowser();
    await db.update(users).set({ mocksGranted: 1 }).where(eq(users.id, other.id)).run();
    expect((await signUp("aziza@mail.uz")).status).toBe(200);
    const { id } = await start();
    await pressStart(id);
    const claimed = await authRequest("/telegram-bot/claim", { id }, { ip: freshIp() });
    expect(claimed.status).toBe(409);
    expect((await db.select().from(users).where(eq(users.id, other.id)).get())?.telegramId).toBe("777");
  });
});

describe("Telegram bot login survives a reload and finishes in any browser", () => {
  it("14 Dec: the button goes to the lesson the student picked, and the first browser still signs in afterwards", async () => {
    const { id } = await start({ next: "/learn/part-2-lesson-0" });
    const firstBrowser = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    await pressStart(id);
    const url = sent.at(-1)!.reply_markup!.inline_keyboard[0][0].url;
    jar.clear(); // Telegram's own browser
    const opened = await openButton(url, "");
    expect(opened.headers.get("location")).toBe("http://localhost/learn/part-2-lesson-0");
    expect(sessionCookie(opened)).toBeTruthy();
    // Back in the browser where the intro was done: its claim still works.
    const claimed = await authRequest("/telegram-bot/claim", { id }, { ip: freshIp(), cookie: firstBrowser });
    expect(claimed.status).toBe(200);
    expect(await db.select().from(users).all()).toHaveLength(1);
  });

  it("a next path from another site, the API or the welcome screen is not kept", async () => {
    for (const next of ["https://evil.example/x", "//evil.example", "/api/auth/sign-out", "/welcome", 42]) {
      jar.clear();
      const { id } = await start({ next });
      await pressStart(id);
      jar.clear();
      const opened = await openButton(sent.at(-1)!.reply_markup!.inline_keyboard[0][0].url, "");
      expect(["http://localhost/welcome", "http://localhost/"]).toContain(opened.headers.get("location"));
    }
  });

  it("a reload keeps the same request, so the Start already pressed still signs this browser in", async () => {
    const first = await start();
    await pressStart(first.id);
    const again = await start(); // the page loaded again (same browser cookie)
    expect(again).toMatchObject({ id: first.id, reused: true });
    const claimed = await authRequest("/telegram-bot/claim", { id: first.id }, { ip: freshIp() });
    expect(claimed.status).toBe(200);
    // Used: the next load makes a new request.
    applySetCookies(claimed);
    expect((await start()).id).not.toBe(first.id);
  });

  it("the bot's reply carries a one-time button that signs in from a browser with no cookie, then the welcome screen", async () => {
    const { id } = await start();
    await pressStart(id);
    const reply = sent.at(-1)!;
    expect(reply.text).toBe(TELEGRAM_COPY.loginDone);
    const button = reply.reply_markup!.inline_keyboard[0][0];
    expect(button.text).toBe(TELEGRAM_COPY.loginButton);
    expect(button.url).toMatch(/^http:\/\/localhost\/api\/auth\/telegram-bot\/finish\?token=[A-Za-z0-9_-]{43}$/);
    // Only the hash of the token is stored.
    const token = new URL(button.url).searchParams.get("token")!;
    const [row] = await db.select().from(authVerifications).all();
    expect(row.identifier).toBe(loginFinishIdentifier(token));

    jar.clear(); // Telegram's own browser: no CEFRO cookies at all
    const opened = await openButton(button.url, "");
    expect(opened.status).toBe(302);
    expect(opened.headers.get("location")).toBe("http://localhost/welcome");
    expect(sessionCookie(opened)).toBeTruthy();
    const [user] = await db.select().from(users).all();
    expect(user).toMatchObject({ telegramId: "777", telegramUsername: "aziza_k" });

    // Once only: the link, and the request it finished, are spent.
    const twice = await openButton(button.url, "");
    expect(twice.headers.get("location")).toBe("http://localhost/login");
    expect(sessionCookie(twice)).toBeUndefined();
    expect((await authRequest("/telegram-bot/claim", { id }, { ip: freshIp(), cookie: `${LOGIN_COOKIE}=whatever` })).status).toBe(401);
  });

  it("a known Telegram account goes Home; an unknown or malformed token goes to sign-in with no session", async () => {
    const { id } = await start();
    await pressStart(id);
    jar.clear();
    await openButton(sent.at(-1)!.reply_markup!.inline_keyboard[0][0].url, "");

    jar.clear();
    const second = await start();
    await pressStart(second.id);
    jar.clear();
    const back = await openButton(sent.at(-1)!.reply_markup!.inline_keyboard[0][0].url, "");
    expect(back.headers.get("location")).toBe("http://localhost/");
    expect(await db.select().from(users).all()).toHaveLength(1);

    for (const token of ["A".repeat(43), "short"]) {
      const response = await openButton(`http://localhost/api/auth/telegram-bot/finish?token=${token}`, "");
      expect(response.headers.get("location")).toBe("http://localhost/login");
      expect(sessionCookie(response)).toBeUndefined();
    }
  });

  it("findOpenLoginRequest: only a fresh, unused request of this browser", async () => {
    const now = new Date("2026-12-13T10:00:00Z");
    const { id, browserSecret } = await createLoginRequest(db, now);
    expect(await findOpenLoginRequest(db, browserSecret, now)).toBe(id);
    expect(await findOpenLoginRequest(db, "another-browser", now)).toBeNull();
    expect(await findOpenLoginRequest(db, null, now)).toBeNull();
    expect(await findOpenLoginRequest(db, browserSecret, new Date(now.getTime() + 16 * 60_000))).toBeNull();
  });
});
