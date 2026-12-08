import { createHash, createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.TELEGRAM_LOGIN = "on";
  process.env.TELEGRAM_BOT_TOKEN = "123456:TEST-login";
});
vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { eq } from "drizzle-orm";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { authSessions, users } from "@/server/db/schema";
import { authRequest, signUp } from "../../../test/auth-helpers";
import { SESSION_COOKIE, jar } from "../../../test/next-headers-mock";
import { resetAuthLimitersForTesting } from "./auth-limits";

const TOKEN = "123456:TEST-login";
let db: Db;
let ip = 0;
const freshIp = () => `10.9.0.${++ip}`;

function widget(id: number, username = "aziza_k") {
  const data = { id, first_name: "Aziza", username, auth_date: Math.floor(Date.now() / 1000) };
  const check = Object.entries(data).map(([k, v]) => `${k}=${v}`).sort().join("\n");
  return { ...data, hash: createHmac("sha256", createHash("sha256").update(TOKEN).digest()).update(check).digest("hex") };
}

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
  resetAuthLimitersForTesting();
});
afterEach(() => setDbForTesting(undefined));

describe("POST /api/auth/sign-in/telegram", () => {
  it("first time: opens an account linked to the Telegram id and signs in; next time: signs in to the same account", async () => {
    const first = await authRequest("/sign-in/telegram", widget(555), { ip: freshIp() });
    expect(first.status).toBe(200);
    expect(first.headers.getSetCookie().some((c) => c.startsWith(SESSION_COOKIE))).toBe(true);
    const [user] = await db.select().from(users).all();
    expect(user).toMatchObject({ kind: "registered", email: "telegram-555@telegram.invalid", telegramId: "555", telegramUsername: "aziza_k" });
    expect(await first.json()).toEqual({ ok: true, userId: user.id }); // no session token in the body

    jar.clear();
    const again = await authRequest("/sign-in/telegram", widget(555, "aziza_new"), { ip: freshIp() });
    expect(again.status).toBe(200);
    const rows = await db.select().from(users).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].telegramUsername).toBe("aziza_new");
    expect(await db.select().from(authSessions).all()).toHaveLength(2);
  });

  it("refuses forged data and creates nothing", async () => {
    const forged = { ...widget(1), id: 2 };
    const response = await authRequest("/sign-in/telegram", forged, { ip: freshIp() });
    expect(response.status).toBe(401);
    expect(await db.select().from(users).all()).toHaveLength(0);
  });

  it("signed in with email: links Telegram to that same account; another account cannot take the same Telegram", async () => {
    await signUp("aziza@example.com", undefined, { ip: freshIp() });
    const linked = await authRequest("/sign-in/telegram", widget(777), { ip: freshIp() });
    expect(linked.status).toBe(200);
    const aziza = (await db.select().from(users).where(eq(users.email, "aziza@example.com")).get())!;
    expect(aziza.telegramId).toBe("777");
    expect(await db.select().from(users).all()).toHaveLength(1);

    jar.clear();
    await signUp("other@example.com", undefined, { ip: freshIp() });
    const taken = await authRequest("/sign-in/telegram", widget(777), { ip: freshIp() });
    expect(taken.status).toBe(409);
    const other = (await db.select().from(users).where(eq(users.email, "other@example.com")).get())!;
    expect(other.telegramId).toBeNull();
  });
});
