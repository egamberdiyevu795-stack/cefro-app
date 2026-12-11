import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { appSettings, speakingAttempts, speakingTasks, users } from "@/server/db/schema";
import { KILL_SWITCH_KEY } from "@/server/cost/ai-cost";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import { lesson7FreeAvailable, lesson7State } from "./lesson7";

/*
 * Lesson 7's free scored test (spec 11 Dec): Part 1.1 and Part 1.2 each give one free attempt per account; a paused AI or
 * the whole app's budget shows "unavailable" before any recording; a failed scoring gives the free attempt back.
 */
const STUDENT = "11111111-1111-4111-8111-111111111111";
const TASK = { "1.1": "a2-part1-1-questions", "1.2": "b1-part1-2-shopping" } as const;
const finished = (part: "1-1" | "1-2") => Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`part-${part}-lesson-${n}`, 1_700_000_000_000]));
let db: Db;
let n = 0;

async function lesson7Attempt(part: "1.1" | "1.2", status: "completed" | "failed") {
  n += 1;
  const at = new Date().toISOString();
  await db
    .insert(speakingAttempts)
    .values({ id: `a${n}`, userId: STUDENT, sessionId: null, taskId: TASK[part], taskVersion: 1, attemptNumber: n, status, paidWith: "lesson7", createdAt: at, updatedAt: at })
    .run();
}
const state = async (part: "1.1" | "1.2") => lesson7State(part, STUDENT, await readLessonProgress(STUDENT));

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  await db
    .insert(users)
    .values([
      {
        id: STUDENT,
        kind: "registered",
        email: "s@example.com",
        // Made before 10 Dec (no Telegram sign-in needed for the free test).
        createdAt: new Date("2026-11-01T00:00:00Z"),
        lessonProgress: JSON.stringify({ done: { ...finished("1-1"), ...finished("1-2") }, resume: {} }),
      },
    ])
    .run();
  await db.insert(speakingTasks).values([
    { id: TASK["1.1"], version: 1, level: "A2", part: 1, title: "T", content: {} },
    { id: TASK["1.2"], version: 1, level: "B1", part: 1, title: "T", content: {} },
  ]).run();
});
afterEach(() => setDbForTesting(undefined));

describe("lesson 7 free scored test", () => {
  it("is open for every student in Part 1.1 and Part 1.2 once the lessons are done, one per part", async () => {
    expect(await state("1.1")).toBe("ai");
    expect(await state("1.2")).toBe("ai");
    await lesson7Attempt("1.2", "completed");
    expect(await lesson7FreeAvailable(STUDENT, "1.2")).toBe(false);
    // The Part 1.2 test does not use up Part 1.1's.
    expect(await lesson7FreeAvailable(STUDENT, "1.1")).toBe(true);
    expect(await state("1.1")).toBe("ai");
  });

  it("AI paused: 'unavailable' before recording; once the pause is lifted the student can do the check", async () => {
    await db.insert(appSettings).values({ key: KILL_SWITCH_KEY, value: "on", updatedAt: new Date().toISOString() }).run();
    expect(await state("1.1")).toBe("unavailable");
    expect(await state("1.2")).toBe("unavailable");
    await db.update(appSettings).set({ value: "off" }).where(eq(appSettings.key, KILL_SWITCH_KEY)).run();
    expect(await state("1.1")).toBe("ai");
  });

  it("a provider error during scoring (attempt failed) does not use up the free attempt", async () => {
    await lesson7Attempt("1.1", "failed");
    expect(await lesson7FreeAvailable(STUDENT, "1.1")).toBe(true);
    expect(await state("1.1")).toBe("ai");
  });

  it("needs that part's lessons finished", async () => {
    await db.update(users).set({ lessonProgress: JSON.stringify({ done: finished("1-2"), resume: {} }) }).where(eq(users.id, STUDENT)).run();
    expect(await state("1.1")).toBe("off");
    expect(await state("1.2")).toBe("ai");
  });
});
