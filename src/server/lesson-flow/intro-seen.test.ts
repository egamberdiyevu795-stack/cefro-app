import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { eq } from "drizzle-orm";
import { PUT } from "@/app/api/account/lesson-intro/route";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { mergeUsers } from "@/server/identity/merge-users";
import { USER_COOKIE_NAME } from "@/server/identity/user-cookie";
import { jar } from "../../../test/next-headers-mock";
import { hasSeenIntro, markIntroSeen } from "./intro-seen";

const A = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
const B = "b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2";
let db: Db;

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
});
afterEach(() => setDbForTesting(undefined));

describe("one-time intro seen, per student", () => {
  it("is false until marked, true after, per student, and the first time stays", async () => {
    await db.insert(users).values([{ id: A }, { id: B }]).run();
    expect(await hasSeenIntro(A)).toBe(false);
    expect(await hasSeenIntro("nobody")).toBe(false);
    await markIntroSeen(A);
    const first = (await db.select().from(users).where(eq(users.id, A)).get())!.lessonIntroSeenAt;
    await markIntroSeen(A);
    expect(await hasSeenIntro(A)).toBe(true);
    expect(await hasSeenIntro(B)).toBe(false);
    expect((await db.select().from(users).where(eq(users.id, A)).get())!.lessonIntroSeenAt).toBe(first);
  });

  it("PUT marks the caller's own user (from the cookie, never the request)", async () => {
    await db.insert(users).values([{ id: A }, { id: B }]).run();
    jar.set(USER_COOKIE_NAME, A);
    // The handler takes no input at all: there is no request field that could name another user.
    const response = await PUT();
    expect(response.status).toBe(204);
    expect(await hasSeenIntro(A)).toBe(true);
    expect(await hasSeenIntro(B)).toBe(false);
  });

  it("carries over when an anonymous visitor signs up", async () => {
    await db.insert(users).values([{ id: A }, { id: B, kind: "registered" }]).run();
    await markIntroSeen(A);
    await mergeUsers(db, { fromUserId: A, intoUserId: B });
    expect(await hasSeenIntro(B)).toBe(true);
  });
});
