import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { examDateStats } from "./overview";

let db: Db;
let n = 0;
const user = (createdAt: string, examDate: string | null, email = `s${++n}@mail.uz`) =>
  db.insert(users).values({ id: `u${++n}`, kind: "registered", email, createdAt: new Date(createdAt), examDate }).run();

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
});
afterEach(() => setDbForTesting(undefined));

it("counts exams before / after each student's own trial end (owner, 15 Dec)", async () => {
  await user("2026-12-09T10:00:00Z", "2026-12-19"); // trial (launch) ends 21 Dec: before
  await user("2026-12-09T10:00:00Z", "2026-12-28"); // after
  await user("2026-12-14T10:00:00Z", "2026-12-23"); // trial ends 24 Dec: before
  await user("2026-12-12T10:00:00Z", "2026-12-14"); // passed
  await user("2026-12-12T10:00:00Z", null); // no date
  await user("2026-12-12T10:00:00Z", "2026-12-20", "t@example.com"); // test account
  const s = await examDateStats(new Date("2026-12-15T03:00:00Z"));
  expect(s).toMatchObject({ beforeTrialEnds: 2, afterTrialEnds: 1, passed: 1, noDate: 1 });
  expect(s.byMonth).toEqual([["2026-12", 3]]);
});
