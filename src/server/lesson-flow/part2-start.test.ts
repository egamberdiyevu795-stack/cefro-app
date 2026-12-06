import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { GET, PUT } from "@/app/api/account/part2-start/route";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { mergeUsers } from "@/server/identity/merge-users";
import { USER_COOKIE_NAME } from "@/server/identity/user-cookie";
import { jar } from "../../../test/next-headers-mock";
import { readPart2Start, savePart2Details, savePart2Extras, savePart2Review } from "./part2-start";

const A = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
const B = "b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2";
const D = { exam: "CEFR", year: "2024", age: "18", place: "home", people: "my family" };
const NOTHING = { details: null, review: false, extras: {}, reviewMore: {} };
let db: Db;

const put = (body: unknown) => PUT(new Request("http://localhost/api/account/part2-start", { method: "PUT", body: JSON.stringify(body) }));

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
  await db.insert(users).values([{ id: A }, { id: B }]).run();
});
afterEach(() => setDbForTesting(undefined));

describe("lesson 2: the student's details are saved for later lessons", () => {
  it("nothing saved at first; details are saved, read back, and replaced", async () => {
    expect(await readPart2Start(A)).toEqual(NOTHING);
    await savePart2Details(A, D);
    expect(await readPart2Start(A)).toEqual({ ...NOTHING, details: D });
    await savePart2Details(A, { ...D, place: "school" });
    expect((await readPart2Start(A)).details?.place).toBe("school");
    expect((await readPart2Start(B)).details).toBeNull();
  });

  it("refuses odd details, and a review mark before any details", async () => {
    await expect(savePart2Details(A, { ...D, exam: "TOEFL" })).rejects.toMatchObject({ status: 400 });
    await expect(savePart2Review(A, true)).rejects.toMatchObject({ status: 400 });
    expect(await readPart2Start(A)).toEqual(NOTHING);
  });

  it("marks the START for extra review and keeps the details; saving details keeps the mark", async () => {
    await savePart2Details(A, D);
    await savePart2Review(A, true);
    expect(await readPart2Start(A)).toEqual({ ...NOTHING, details: D, review: true });
    await savePart2Details(A, { ...D, age: "19" });
    expect(await readPart2Start(A)).toEqual({ ...NOTHING, details: { ...D, age: "19" }, review: true });
    await savePart2Review(A, false);
    expect((await readPart2Start(A)).review).toBe(false);
  });

  it("the route saves for the caller's own user, never one named in the body", async () => {
    jar.set(USER_COOKIE_NAME, A);
    expect((await put({ details: D, userId: B })).status).toBe(204);
    expect((await readPart2Start(A)).details).toEqual(D);
    expect((await readPart2Start(B)).details).toBeNull();
    expect((await put({ review: true })).status).toBe(204);
    expect((await readPart2Start(A)).review).toBe(true);
    expect((await put({ details: { ...D, year: "x" } })).status).toBe(400);
    expect((await put({})).status).toBe(400);
  });

  it("GET returns the caller's own details and extras only; a visitor with no identity gets none", async () => {
    await savePart2Details(A, D);
    await savePart2Extras(A, { grade: "9th" });
    await savePart2Details(B, { ...D, place: "school" });
    expect(await (await GET()).json()).toEqual({ details: null, extras: {} });
    jar.set(USER_COOKIE_NAME, A);
    const res = await GET();
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ details: D, extras: { grade: "9th" } });
  });

  it("carries over when an anonymous visitor signs up", async () => {
    await db.update(users).set({ kind: "registered" }).where((await import("drizzle-orm")).eq(users.id, B)).run();
    await savePart2Details(A, D);
    await mergeUsers(db, { fromUserId: A, intoUserId: B });
    expect((await readPart2Start(B)).details).toEqual(D);
  });

  it("lessons 3 and 4: grade, hours and university are saved and merged; odd values are refused", async () => {
    await savePart2Extras(A, { grade: "9th", hours: "2" });
    expect((await readPart2Start(A)).extras).toEqual({ grade: "9th", hours: "2" });
    await savePart2Extras(A, { university: "Westminster" });
    expect((await readPart2Start(A)).extras).toEqual({ grade: "9th", hours: "2", university: "Westminster" });
    await savePart2Extras(A, { hours: "3" });
    expect((await readPart2Start(A)).extras).toEqual({ grade: "9th", hours: "3", university: "Westminster" });
    await expect(savePart2Extras(A, { grade: "ninth" })).rejects.toMatchObject({ status: 400 });
    await expect(savePart2Extras(A, { hours: "99" })).rejects.toMatchObject({ status: 400 });
    await expect(savePart2Extras(A, { university: "<b>x</b>" })).rejects.toMatchObject({ status: 400 });
    await expect(savePart2Extras(A, {})).rejects.toMatchObject({ status: 400 });
    expect((await readPart2Start(B)).extras).toEqual({});
  });

  it("the MIDDLE and the END can be marked for extra review, separately from the START", async () => {
    await savePart2Details(A, D);
    await savePart2Review(A, true, "middle");
    await savePart2Review(A, true, "end");
    expect(await readPart2Start(A)).toEqual({ ...NOTHING, details: D, reviewMore: { middle: true, end: true } });
    await savePart2Review(A, false, "middle");
    const now = await readPart2Start(A);
    expect(now.reviewMore).toEqual({ end: true });
    expect(now.review).toBe(false);
    await savePart2Details(A, { ...D, age: "19" });
    expect((await readPart2Start(A)).reviewMore).toEqual({ end: true });
  });

  it("the route saves extras and chunk review marks for the caller", async () => {
    jar.set(USER_COOKIE_NAME, A);
    await savePart2Details(A, D);
    expect((await put({ extras: { grade: "10th", hours: "1" } })).status).toBe(204);
    expect((await put({ review: true, chunk: "end" })).status).toBe(204);
    const saved = await readPart2Start(A);
    expect(saved.extras).toEqual({ grade: "10th", hours: "1" });
    expect(saved.reviewMore).toEqual({ end: true });
    expect((await put({ review: true, chunk: "q3" })).status).toBe(400);
    expect((await put({ extras: { grade: "x" } })).status).toBe(400);
  });
});
