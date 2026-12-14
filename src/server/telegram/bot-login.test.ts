import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.TELEGRAM_LOGIN = "on";
  process.env.TELEGRAM_BOT_TOKEN = "123456:TEST-bot-login";
});
vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { telegramLoginRequests, users } from "@/server/db/schema";
import { resetAuthLimitersForTesting } from "@/server/auth/auth-limits";
import { authRequest, signUp } from "../../../test/auth-helpers";
import { SESSION_COOKIE, applySetCookies, jar } from "../../../test/next-headers-mock";
import { TELEGRAM_COPY, handleUpdate } from "./bot";
import { LOGIN_COOKIE, claimLoginRequest, confirmLoginRequest, createLoginRequest, loginRequestIdFromStart } from "./bot-login";

let db: Db;
let ip = 0;
const freshIp = () => `10.8.0.${++ip}`;
const sent: { chat_id: unknown; text: unknown }[] = [];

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

async function start() {
  const response = await authRequest("/telegram-bot/start", {}, { ip: freshIp() });
  expect(response.status).toBe(200);
  applySetCookies(response);
  return (await response.json()) as { id: string; url: string };
}

describe("Telegram bot login (owner, 9 Dec: tap, Start in Telegram, signed in)", () => {
  it("start gives a t.me link and an HttpOnly cookie; Start in the bot signs this browser in once", async () => {
    const { id, url } = await start();
    expect(url).toBe(`https://t.me/Cefrobot?start=login_${id}`);
    expect(jar.has(LOGIN_COOKIE)).toBe(true);

    expect((await authRequest("/telegram-bot/claim", { id }, { ip: freshIp() })).status).toBe(202); // not pressed yet

    await pressStart(id);
    expect(sent.at(-1)).toEqual({ chat_id: 777, text: TELEGRAM_COPY.loginDone });

    const claimed = await authRequest("/telegram-bot/claim", { id }, { ip: freshIp() });
    expect(claimed.status).toBe(200);
    expect(claimed.headers.getSetCookie().some((c) => c.startsWith(SESSION_COOKIE))).toBe(true);
    const [user] = await db.select().from(users).all();
    expect(user).toMatchObject({ email: "telegram-777@telegram.invalid", telegramId: "777", telegramUsername: "aziza_k" });

    // Used: a second claim (a replay) is refused.
    expect((await authRequest("/telegram-bot/claim", { id }, { ip: freshIp() })).status).toBe(401);
  });

  it("another browser cannot claim someone's request, even after Start", async () => {
    const { id } = await start();
    await pressStart(id);
    const other = await authRequest("/telegram-bot/claim", { id }, { ip: freshIp(), cookie: `${LOGIN_COOKIE}=someone-else` });
    expect(other.status).toBe(401);
    expect(await db.select().from(users).all()).toHaveLength(0);
  });

  it("signed in with email: Start links Telegram to that same account", async () => {
    await signUp("aziza@example.com", undefined, { ip: freshIp() });
    const { id } = await start();
    await pressStart(id);
    expect((await authRequest("/telegram-bot/claim", { id }, { ip: freshIp() })).status).toBe(200);
    const rows = await db.select().from(users).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ email: "aziza@example.com", telegramId: "777" });
  });

  it("an old or unknown link: the bot says so and nothing is confirmed", async () => {
    const now = new Date("2026-12-09T10:00:00Z");
    const { id, browserSecret } = await createLoginRequest(db, now);
    const later = new Date(now.getTime() + 16 * 60_000);
    expect(await confirmLoginRequest(db, id, { id: "1", username: null, firstName: null }, later)).toBe(false);
    expect(await claimLoginRequest(db, id, browserSecret, later)).toEqual({ state: "invalid", reason: "expired" });
    await pressStart("0".repeat(32));
    expect(sent.at(-1)).toMatchObject({ text: TELEGRAM_COPY.loginExpired });
    expect((await db.select().from(telegramLoginRequests).all())[0].confirmedAt).toBeNull();
  });

  it("reads only well-formed start payloads", () => {
    const id = "a".repeat(32);
    expect(loginRequestIdFromStart(`/start login_${id}`)).toBe(id);
    expect(loginRequestIdFromStart(`/start@Cefrobot login_${id}`)).toBe(id);
    expect(loginRequestIdFromStart("/start login_xyz")).toBeNull();
    expect(loginRequestIdFromStart("/start access-ab12cd34")).toBeNull();
    expect(loginRequestIdFromStart("hello")).toBeNull();
  });
});
