import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addDays, todayIn } from "@/domain/exam-date";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { removeExamDate, saveExamDate, skipExamDate } from "@/server/exam-date/exam-date-store";
import { introExamFor } from "./intro-exam";

const A = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
const NOW = new Date("2026-11-29T08:00:00Z");
const today = todayIn(NOW);
let db: Db;

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  await db.insert(users).values({ id: A }).run();
});
afterEach(() => setDbForTesting(undefined));

describe("the intro reads the exam date saved on the dashboard", () => {
  it("no user, or no date: not set (the 14-day plan)", async () => {
    expect(await introExamFor(null, NOW)).toEqual({ kind: "none" });
    expect(await introExamFor(A, NOW)).toEqual({ kind: "none" });
  });

  it("a saved date: days left with minutes per day, tomorrow, today", async () => {
    await saveExamDate(A, addDays(today, 7), NOW);
    expect(await introExamFor(A, NOW)).toEqual({ kind: "days", days: 7, minutesPerDay: 10 });
    await saveExamDate(A, addDays(today, 2), NOW);
    expect(await introExamFor(A, NOW)).toEqual({ kind: "days", days: 2, minutesPerDay: 20 });
    await saveExamDate(A, addDays(today, 1), NOW);
    expect(await introExamFor(A, NOW)).toEqual({ kind: "tomorrow" });
    await saveExamDate(A, today, NOW);
    expect(await introExamFor(A, NOW)).toEqual({ kind: "today" });
  });

  it("Skip and Sanani o’chirish: not set; a saved date that has passed: already passed", async () => {
    await skipExamDate(A);
    expect(await introExamFor(A, NOW)).toEqual({ kind: "none" });
    await saveExamDate(A, addDays(today, 3), NOW);
    await removeExamDate(A);
    expect(await introExamFor(A, NOW)).toEqual({ kind: "none" });
    await saveExamDate(A, addDays(today, 3), NOW);
    expect(await introExamFor(A, new Date(NOW.getTime() + 10 * 86400000))).toEqual({ kind: "passed" });
  });

  it("another student's date is never read", async () => {
    const B = "b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2";
    await db.insert(users).values({ id: B }).run();
    await saveExamDate(B, addDays(today, 5), NOW);
    expect(await introExamFor(A, NOW)).toEqual({ kind: "none" });
  });
});
