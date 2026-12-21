import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { GET, PUT } from "@/app/api/account/lesson-progress/route";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { mergeUsers } from "@/server/identity/merge-users";
import { jar } from "../../../test/next-headers-mock";
import { readLessonProgress, saveLessonProgress } from "./lesson-progress";

const A = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
const B = "b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2";
const resume = (index: number, at = Date.now() - 1000) => ({ index, completed: ["l2-1"], answers: {}, mistakes: {}, roundPeeks: {}, practice: {}, at });
let db: Db;

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
  await db.insert(users).values([{ id: A }, { id: B }]).run();
});
afterEach(() => setDbForTesting(undefined));

describe("lesson progress is kept on the server", () => {
  it("keeps where a lesson was left, then that it is finished (and drops the place)", async () => {
    expect(await readLessonProgress(A)).toEqual({ done: {}, resume: {} });
    await saveLessonProgress(A, { step: "part-2-lesson-2", resume: resume(3) });
    expect((await readLessonProgress(A)).resume["part-2-lesson-2"].index).toBe(3);
    await saveLessonProgress(A, { step: "part-2-lesson-2", done: true });
    const p = await readLessonProgress(A);
    expect(Object.keys(p.done)).toEqual(["part-2-lesson-2"]);
    expect(p.resume["part-2-lesson-2"]).toBeUndefined();
    expect(await readLessonProgress(B)).toEqual({ done: {}, resume: {} });
  });

  it("an older save arriving late never undoes a newer one; unknown lessons are refused", async () => {
    await saveLessonProgress(A, { step: "part-2-lesson-3a", resume: resume(5, Date.now() - 100) });
    await saveLessonProgress(A, { step: "part-2-lesson-3a", resume: resume(2, Date.now() - 5000) });
    expect((await readLessonProgress(A)).resume["part-2-lesson-3a"].index).toBe(5);
    await expect(saveLessonProgress(A, { step: "admin", done: true })).rejects.toMatchObject({ status: 400 });
    await expect(saveLessonProgress(A, { step: "part-2-lesson-1" })).rejects.toMatchObject({ status: 400 });
  });

  it("keeps the student's own words, and loses nothing when saves arrive together", async () => {
    const own = { answers: { "1": { p: "012", s: { tashkent: "Chirchiq" }, at: Date.now() - 50 } } };
    await Promise.all([
      saveLessonProgress(A, { own }),
      saveLessonProgress(A, { step: "part-1-1-lesson-4b", resume: resume(3) }),
      saveLessonProgress(A, { step: "part-1-1-lesson-4a", done: true }),
    ]);
    const p = await readLessonProgress(A);
    expect(p.own).toEqual(own);
    expect(p.resume["part-1-1-lesson-4b"].index).toBe(3);
    expect(Object.keys(p.done)).toEqual(["part-1-1-lesson-4a"]);
    await expect(saveLessonProgress(A, { own: {} })).rejects.toMatchObject({ status: 400 });
  });

  it("a save from a page opened before lesson 4 became two counts for its halves", async () => {
    await saveLessonProgress(A, { step: "part-1-1-lesson-4", done: true });
    expect(Object.keys((await readLessonProgress(A)).done).sort()).toEqual(["part-1-1-lesson-4a", "part-1-1-lesson-4b"]);
  });

  it("keeps the start part with how long until the exam; an unknown exam answer is ignored", async () => {
    await saveLessonProgress(A, { start: "2", exam: "gt3m" });
    expect((await readLessonProgress(A)).start).toMatchObject({ part: "2", exam: "gt3m" });
    await saveLessonProgress(B, { start: "1.2", exam: "next-year" });
    const b = (await readLessonProgress(B)).start;
    expect(b).toMatchObject({ part: "1.2" });
    expect(b?.exam).toBeUndefined();
  });

  it("a visitor's progress joins the account's at sign-up", async () => {
    await saveLessonProgress(A, { step: "part-2-lesson-0", done: true });
    await saveLessonProgress(B, { step: "part-2-lesson-1", done: true });
    await mergeUsers(db, { fromUserId: A, intoUserId: B });
    expect(Object.keys((await readLessonProgress(B)).done).sort()).toEqual(["part-2-lesson-0", "part-2-lesson-1"]);
  });

  it("GET and PUT answer for the caller only", async () => {
    const res = await PUT(new Request("http://localhost/api/account/lesson-progress", { method: "PUT", body: JSON.stringify({ step: "part-2-lesson-0", done: true }) }));
    expect(res.status).toBe(204);
    const got = await (await GET()).json();
    expect(Object.keys(got.done)).toEqual(["part-2-lesson-0"]);
  });
});
