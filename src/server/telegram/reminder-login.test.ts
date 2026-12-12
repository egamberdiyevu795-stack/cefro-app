import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { eq } from "drizzle-orm";
import { GET } from "@/app/api/auth/[...all]/route";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { authSessions, authVerifications, users } from "@/server/db/schema";
import { signUp } from "../../../test/auth-helpers";
import { SESSION_COOKIE, applySetCookies, jar } from "../../../test/next-headers-mock";
import { resetAuthLimitersForTesting } from "@/server/auth/auth-limits";
import { REMINDER_LOGIN_TTL_MS, createReminderLoginToken, reminderLoginIdentifier, safeLessonPath } from "./reminder-login";
import { reminderUrl } from "./reminders";

let db: Db;
let ip = 0;
const freshIp = () => `10.7.0.${++ip}`;

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
  resetAuthLimitersForTesting();
});
afterEach(() => setDbForTesting(undefined));

function open(token: string, step = "part-1-2-lesson-0", cookie?: string) {
  const headers: Record<string, string> = { "x-forwarded-for": freshIp() };
  if (cookie) headers.cookie = cookie;
  return GET(new Request(`http://localhost/api/auth/reminder-login?${new URLSearchParams({ token, step })}`, { headers }));
}

async function student(email: string): Promise<string> {
  await signUp(email, undefined, { ip: freshIp() });
  jar.clear(); // the reminder is opened in Telegram's browser, which has no session
  return (await db.select({ id: users.id }).from(users).where(eq(users.email, email)).get())!.id;
}

const sessionCookie = (response: Response) => response.headers.getSetCookie().find((c) => c.startsWith(SESSION_COOKIE));

describe("one-tap sign-in from a Telegram reminder", () => {
  it("signs the student in once and opens the lesson, marked as from a reminder; the link does not work twice", async () => {
    const id = await student("aziza@example.com");
    const token = await createReminderLoginToken(db, id);
    // Only the hash is stored.
    const [row] = await db.select().from(authVerifications).all();
    expect(row.identifier).toBe(reminderLoginIdentifier(token));
    expect(row.identifier).not.toContain(token);

    const first = await open(token);
    expect(first.status).toBe(302);
    expect(first.headers.get("location")).toBe("http://localhost/learn/part-1-2-lesson-0?manba=telegram-eslatma");
    expect(sessionCookie(first)).toBeTruthy();
    const sessions = await db.select().from(authSessions).where(eq(authSessions.userId, id)).all();
    expect(sessions.length).toBeGreaterThanOrEqual(2); // the sign-up session plus this one

    const again = await open(token);
    expect(again.status).toBe(302);
    expect(again.headers.get("location")).toBe("http://localhost/learn/part-1-2-lesson-0?manba=telegram-eslatma");
    expect(sessionCookie(again)).toBeUndefined();
  });

  it("an expired, unknown or malformed token only opens the lesson", async () => {
    const id = await student("old@example.com");
    const past = new Date(Date.now() - REMINDER_LOGIN_TTL_MS - 60_000);
    const expired = await createReminderLoginToken(db, id, past);
    for (const token of [expired, "A".repeat(43), "not-a-token"]) {
      const response = await open(token);
      expect(response.status).toBe(302);
      expect(sessionCookie(response)).toBeUndefined();
    }
  });

  it("a browser already signed in to another account stays on that account", async () => {
    const aziza = await student("aziza2@example.com");
    await signUp("brother@example.com", undefined, { ip: freshIp() });
    const cookie = [...jar.entries()].map(([n, v]) => `${n}=${v}`).join("; ");
    const response = await open(await createReminderLoginToken(db, aziza), "speaking-intro", cookie);
    expect(response.status).toBe(302);
    expect(sessionCookie(response)).toBeUndefined();
    applySetCookies(response);
    expect(response.headers.get("location")).toBe("http://localhost/learn/speaking-intro?manba=telegram-eslatma");
  });

  it("never redirects outside the lessons", async () => {
    expect(safeLessonPath("part-2-lesson-3a")).toBe("/learn/part-2-lesson-3a");
    for (const bad of ["//evil.example", "https://evil.example", "../admin", "", null, "A".repeat(80)]) expect(safeLessonPath(bad)).toBe("/");
    const id = await student("x@example.com");
    const response = await open(await createReminderLoginToken(db, id), "//evil.example");
    expect(response.headers.get("location")).toBe("http://localhost/?manba=telegram-eslatma");
  });

  it("the reminder's button link carries the token and the lesson; without a token it is the plain lesson link", () => {
    expect(reminderUrl("https://cefro.test", "speaking-intro", "tok_en")).toBe("https://cefro.test/api/auth/reminder-login?token=tok_en&step=speaking-intro");
    expect(reminderUrl("https://cefro.test", "speaking-intro")).toBe("https://cefro.test/learn/speaking-intro?manba=telegram-eslatma");
  });
});
