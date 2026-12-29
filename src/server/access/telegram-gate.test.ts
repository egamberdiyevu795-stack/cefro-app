import { beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, setDbForTesting } from "@/server/db/client";
import { users } from "@/server/db/schema";

const bot = vi.hoisted(() => ({ name: "Cefrobot" as string | null }));
vi.mock("@/server/auth/telegram-plugin", () => ({ telegramBotName: () => bot.name }));
vi.mock("@/server/access/admin", () => ({ adminRoleOf: async (id: string) => (id === ADMIN ? "owner" : null) }));

import { GUEST_LESSONS, telegramGateHref, telegramRequiredFor } from "./telegram-gate";

const ANON = "a0000000-0000-4000-8000-000000000000";
const EMAIL = "e0000000-0000-4000-8000-000000000000";
const TG = "70000000-0000-4000-8000-000000000000";
const TEACHER = "c0000000-0000-4000-8000-000000000000";
const ADMIN = "d0000000-0000-4000-8000-000000000000";
const LESSON = "part-2-lesson-2";

beforeEach(async () => {
  bot.name = "Cefrobot";
  const db = await openDatabase(":memory:");
  setDbForTesting(db);
  const createdAt = new Date("2026-12-01T00:00:00Z");
  await db.insert(users).values([
    { id: ANON, kind: "anonymous", createdAt },
    { id: EMAIL, kind: "registered", email: "a@example.com", createdAt },
    { id: TG, kind: "registered", email: "tg@example.com", telegramId: "123", createdAt },
    { id: TEACHER, kind: "registered", email: "t@example.com", mocksUnlimited: true, createdAt },
    { id: ADMIN, kind: "registered", email: "owner@example.com", createdAt },
  ]).run();
});

describe("Telegram before lessons (owner, 13 Dec)", () => {
  it("asks visitors and email accounts, not Telegram accounts, teachers or admins", async () => {
    expect(await telegramRequiredFor(null, LESSON)).toBe(true);
    expect(await telegramRequiredFor(ANON, LESSON)).toBe(true);
    expect(await telegramRequiredFor(EMAIL, LESSON)).toBe(true);
    expect(await telegramRequiredFor(TG, LESSON)).toBe(false);
    expect(await telegramRequiredFor(TEACHER, LESSON)).toBe(false);
    expect(await telegramRequiredFor(ADMIN, LESSON)).toBe(false);
  });
  it("keeps the first lessons open and asks nothing while Telegram login is off", async () => {
    expect(await telegramRequiredFor(null, "speaking-intro")).toBe(false);
    expect(await telegramRequiredFor(ANON, "intro")).toBe(false);
    bot.name = null;
    expect(await telegramRequiredFor(EMAIL, LESSON)).toBe(false);
  });
  it("comes back to the lesson", () => {
    expect(telegramGateHref(LESSON)).toBe("/telegram?sabab=darslar&next=%2Flearn%2Fpart-2-lesson-2");
  });
  it("lets anyone try lessons 0 and 1 of every part without an account (Umid, 28 Dec); the second lesson asks", async () => {
    expect([...GUEST_LESSONS].sort()).toEqual(
      ["part-1-1-lesson-0", "part-1-1-lesson-1", "part-1-2-lesson-0", "part-1-2-lesson-1", "part-2-lesson-0", "part-2-lesson-1", "part-3-lesson-0", "part-3-lesson-1"],
    );
    for (const step of GUEST_LESSONS) {
      expect(await telegramRequiredFor(null, step)).toBe(false);
      expect(await telegramRequiredFor(ANON, step)).toBe(false);
      expect(await telegramRequiredFor(EMAIL, step)).toBe(false);
    }
    for (const step of ["part-1-1-lesson-2", "part-1-2-lesson-2", "part-2-lesson-2", "part-3-lesson-2"]) expect(await telegramRequiredFor(ANON, step)).toBe(true);
  });
});
