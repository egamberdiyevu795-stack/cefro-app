import { createHash, createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.TELEGRAM_LOGIN = "on";
  process.env.TELEGRAM_BOT_TOKEN = "123456:TEST-account";
});
vi.mock("next/headers", async () => (await import("../../../../test/next-headers-mock")).nextHeadersMock);
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => undefined,
}));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
  usePathname: () => "/",
}));

import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import ProfilePage from "@/app/profile/page";
import { FRESH_SIGN_IN_MS } from "@/server/account/fresh-sign-in";
import { resetAuthLimitersForTesting } from "@/server/auth/auth-limits";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { authSessions, users } from "@/server/db/schema";
import { PASSWORD, authRequest, signUp } from "../../../../test/auth-helpers";
import { applySetCookies, jar } from "../../../../test/next-headers-mock";
import { POST as postDelete } from "./delete/route";

/* A Telegram account has no password: how it is shown on the Account page, and how it is deleted (25 Dec). */

let db: Db;
let ip = 0;
const freshIp = () => `10.8.0.${++ip}`;
const remove = (body: unknown) =>
  postDelete(new Request("http://localhost/api/account/delete", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost" }, body: JSON.stringify(body) }));
const page = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup((await ProfilePage({ params: Promise.resolve({}), searchParams: Promise.resolve(query) } as never)) as React.ReactElement);
const find = (telegramId: string) => db.select().from(users).where(eq(users.telegramId, telegramId)).get();

async function telegramSignIn(id: number, username?: string) {
  const data = { id, first_name: "Aziza", ...(username ? { username } : {}), auth_date: Math.floor(Date.now() / 1000) };
  const check = Object.entries(data).map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const hash = createHmac("sha256", createHash("sha256").update("123456:TEST-account").digest()).update(check).digest("hex");
  const response = await authRequest("/sign-in/telegram", { ...data, hash }, { ip: freshIp() });
  applySetCookies(response);
  return response;
}
const ageSessions = () => db.update(authSessions).set({ createdAt: new Date(Date.now() - FRESH_SIGN_IN_MS - 60_000) }).run();

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
  resetAuthLimitersForTesting();
});
afterEach(() => setDbForTesting(undefined));

describe("a Telegram account on the Account page", () => {
  it("shows @username, never the placeholder email, and no password form", async () => {
    await telegramSignIn(555, "aziza_k");
    const markup = await page();
    expect(markup).toMatch(/data-testid="profile-telegram"[^>]*>@aziza_k</);
    expect(markup).not.toContain("telegram.invalid");
    expect(markup).not.toContain('data-testid="profile-email"');
    expect(markup).not.toContain("Hozirgi parol");
  });

  it("without a @username it still says Telegram is linked", async () => {
    await telegramSignIn(556);
    expect(await page()).toMatch(/data-testid="profile-telegram"[^>]*>Ulangan</);
  });

  it("the delete step: only DELETE right after signing in; an older sign-in is asked to sign in again", async () => {
    await telegramSignIn(555, "aziza_k");
    const fresh = await page({ ochirish: "1" });
    expect(fresh).toContain("DELETE deb yozing");
    expect(fresh).not.toContain("Parolingiz");
    expect(fresh).toContain("Hisobingiz: ism va Telegram");
    await ageSessions();
    const old = await page({ ochirish: "1" });
    expect(old).toContain('data-testid="delete-sign-in-again"');
    expect(old).toContain('data-testid="telegram-login"');
    expect(old).not.toContain("Hammasini o’chirish");
  });
});

describe("deleting a Telegram account", () => {
  it("needs DELETE and a sign-in from the last minutes; then the account is gone", async () => {
    await telegramSignIn(555, "aziza_k");
    await ageSessions();
    const refused = await remove({ confirm: "DELETE" });
    expect(refused.status).toBe(403);
    expect(((await refused.json()) as { error: { code: string } }).error.code).toBe("sign_in_again");
    expect(await find("555")).toBeTruthy();

    await telegramSignIn(555, "aziza_k");
    expect((await remove({ confirm: "delete" })).status).toBe(400);
    expect(await find("555")).toBeTruthy();
    expect((await remove({ confirm: "DELETE" })).status).toBe(204);
    expect(await db.select().from(users).all()).toHaveLength(0);
    expect(await db.select().from(authSessions).all()).toHaveLength(0);
  });

  it("another Telegram on the same browser opens its own account and cannot take over or delete the first", async () => {
    await telegramSignIn(555, "aziza_k");
    const aziza = (await find("555"))!;
    await ageSessions();
    expect((await telegramSignIn(999, "stranger")).status).toBe(200);
    expect((await find("555"))?.id).toBe(aziza.id);
    expect((await find("999"))?.id).not.toBe(aziza.id);
    expect((await remove({ confirm: "DELETE" })).status).toBe(204); // the stranger's own, new account
    expect((await find("555"))?.id).toBe(aziza.id);
  });

  it("an account with a password still needs it, also right after signing in and with Telegram linked", async () => {
    await signUp("aziza@example.com", PASSWORD, { ip: freshIp() });
    await telegramSignIn(777, "aziza_k");
    for (const body of [{ confirm: "DELETE" }, { confirm: "DELETE", password: "wrong one" }]) expect((await remove(body)).status).toBe(400);
    const markup = await page({ ochirish: "1" });
    expect(markup).toMatch(/data-testid="profile-email"[^>]*>aziza@example.com</);
    expect(markup).toContain("Parolingiz");
    expect((await remove({ confirm: "DELETE", password: PASSWORD })).status).toBe(204);
  });
});
