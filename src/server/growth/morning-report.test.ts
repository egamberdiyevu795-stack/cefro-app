import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { morningReport } from "@/domain/growth/morning-report";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { purchaseRequests, users } from "@/server/db/schema";
import { morningStats } from "./morning-report";

// Owner, 14 Dec: one short report at 08:00, yesterday against the week's goal, ending with one task.
const now = new Date("2026-12-16T03:00:00Z"); // Wednesday 08:00 Tashkent; "yesterday" is Tuesday 15 Dec
const at = (iso: string) => new Date(iso);
let db: Db;
let n = 0;
const user = (createdAt: string, extra: Partial<typeof users.$inferInsert> = {}) =>
  db.insert(users).values({ id: `u${++n}`, kind: "registered", email: `s${n}@mail.uz`, createdAt: at(createdAt), ...extra }).run();

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
});
afterEach(() => setDbForTesting(undefined));

describe("morning report", () => {
  it("counts yesterday's sign-ups, the week from Monday, who studied, trials ending and payments", async () => {
    const tueLesson = Date.parse("2026-12-15T12:00:00Z");
    await user("2026-12-15T05:00:00Z", { lessonProgress: JSON.stringify({ done: { "speaking-intro": tueLesson }, resume: {} }) }); // new Tue, studied
    await user("2026-12-15T18:00:00Z"); // Tue 23:00 Tashkent
    await user("2026-12-14T10:00:00Z"); // Monday: this week, not yesterday
    await user("2026-12-06T10:00:00Z", { lessonProgress: JSON.stringify({ done: { "part-2-lesson-1": tueLesson }, resume: {} }) }); // came back; its trial (from the 11 Dec launch) ends 21 Dec
    await user("2026-12-15T06:00:00Z", { email: "x@example.com" }); // test account
    await user("2026-12-15T19:30:00Z"); // Wed 00:30 Tashkent: today, not yesterday
    await db.insert(purchaseRequests).values({ id: "p1", userId: "u4", kind: "purchase", createdAt: "2026-12-15T07:00:00Z", updatedAt: "2026-12-15T07:00:00Z", approvedAt: "2026-12-15T08:00:00Z" }).run();
    const stats = await morningStats(now, db);
    expect(stats).toMatchObject({ weekday: 2, newYesterday: 2, newThisWeek: 3, studied: 2, returned: 1, trialEndsToday: 0, paymentsYesterday: 1 });
    // 21 Dec 08:00 Tashkent: every account from before the launch ends its trial that day.
    expect((await morningStats(new Date("2026-12-21T03:00:00Z"), db)).trialEndsToday).toBe(1);
  });

  it("five lines: yesterday vs its goal, the week bar, study, money, one task", () => {
    const text = morningReport({ weekday: 2, newYesterday: 24, newThisWeek: 68, studied: 31, returned: 9, trialEndsToday: 4, paymentsYesterday: 1, stoppedAfterIntro: 12 });
    expect(text.split("\n")).toEqual([
      "☀️ Kecha: +24 yangi o‘quvchi (maqsad 20 ✅)",
      "Hafta: 68/170 ▓▓▓░░░░░",
      "Dars qilganlar: 31 · qaytib kelganlar: 9",
      "Sinovi bugun tugaydi: 4 · to‘lovlar: 1",
      "👉 Bugun: faqat intro qilgan 5 ta o‘quvchiga yozing (Admin → Students)",
    ]);
    expect(morningReport({ weekday: 6, newYesterday: 12, newThisWeek: 0, studied: 0, returned: 0, trialEndsToday: 0, paymentsYesterday: 0, stoppedAfterIntro: 0 })).toContain("(maqsad 30 ⏳)");
  });
});
