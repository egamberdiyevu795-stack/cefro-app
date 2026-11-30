import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { GET as getSettings } from "@/app/api/admin/settings/route";
import { GET as searchRoute } from "@/app/api/admin/users/route";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { practiceSessions, speakingAttempts, speakingTasks, users } from "@/server/db/schema";
import { startOrResumeMock } from "@/server/sessions/mock-service";
import { jar } from "../../../test/next-headers-mock";
import {
  accessLockFor,
  accessSummary,
  assertCanStartMock,
  assertPracticeAllowance,
  assertRetryAllowance,
  readAccessSettings,
  saveAccessSettings,
  setAccessLimitsForTesting,
} from "./access-store";
import { adminRoleOf, changeAccess, listManagers, recentGrants, searchStudents, usageStats, type Admin } from "./admin";

const OWNER = "o0o0o0o0-o0o0-4o0o-8o0o-o0o0o0o0o0o0".replace(/o/g, "0");
const STUDENT = "s1s1s1s1-s1s1-4s1s-8s1s-s1s1s1s1s1s1".replace(/s/g, "1");
const GUEST = "g2g2g2g2-g2g2-4g2g-8g2g-g2g2g2g2g2g2".replace(/g/g, "2");
const NOW = new Date("2026-11-30T10:00:00Z"); // 15:00 in Tashkent
const owner: Admin = { userId: OWNER, email: "egamberdiyevu796@gmail.com", role: "owner" };
let db: Db;
let n = 0;

async function answer(userId: string, at: Date, sessionId: string | null = null, previousAttemptId: string | null = null): Promise<string> {
  n += 1;
  const id = `a${n}`;
  await db.insert(speakingAttempts).values({ id, userId, sessionId, previousAttemptId, taskId: "t", taskVersion: 1, attemptNumber: n, status: "completed", createdAt: at.toISOString(), updatedAt: at.toISOString() }).run();
  return id;
}

const SETTINGS = { freeMocks: 0, freePracticePerDay: 3, supportTelegram: "eu_o5", freeRetries: 1, retriesPerMock: 1 };

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
  setAccessLimitsForTesting(true);
  await db.insert(users).values([
    { id: OWNER, kind: "registered", email: "egamberdiyevu796@gmail.com", name: "Umid" },
    { id: STUDENT, kind: "registered", email: "aziza@example.com", name: "Aziza Karimova" },
    { id: GUEST },
  ]).run();
  await db.insert(speakingTasks).values({ id: "t", version: 1, level: "B2", part: 2, title: "T", content: {} }).run();
});
afterEach(() => {
  setDbForTesting(undefined);
  setAccessLimitsForTesting(undefined);
});

describe("access limits", () => {
  it("are off unless switched on (tests, development, Preview): nobody is locked", async () => {
    setAccessLimitsForTesting(false);
    expect(await accessLockFor(STUDENT, "mock", NOW)).toBeNull();
    await expect(assertCanStartMock(STUDENT, NOW)).resolves.toBeUndefined();
  });

  it("mocks: none free by default; a given one can be started once, then the next is refused; a visitor needs an account", async () => {
    expect(await accessLockFor(STUDENT, "mock", NOW)).toBe("no_mocks");
    await expect(startOrResumeMock(STUDENT, NOW.getTime())).rejects.toMatchObject({ status: 403, code: "mock_access_needed" });
    await changeAccess(owner, STUDENT, { addMocks: 1 }, NOW);
    const { mock } = await startOrResumeMock(STUDENT, NOW.getTime());
    // Resuming the same mock uses nothing more.
    expect((await startOrResumeMock(STUDENT, NOW.getTime() + 1000)).mock.id).toBe(mock.id);
    expect((await accessSummary(STUDENT, NOW)).mocksLeft).toBe(0);
    expect(await accessLockFor(GUEST, "mock", NOW)).toBe("mock_needs_account");
    expect(await accessLockFor(null, "mock", NOW)).toBe("mock_needs_account");
  });

  it("practice: the free amount a day (Tashkent days), mock parts not counted; the account's own number and unlimited", async () => {
    await saveAccessSettings(OWNER, { ...SETTINGS, freePracticePerDay: 2 }, NOW);
    await answer(STUDENT, new Date("2026-11-29T18:30:00Z")); // yesterday in Tashkent (23:30)
    await answer(STUDENT, new Date("2026-11-30T05:00:00Z"));
    await db.insert(practiceSessions).values({ id: "m1", userId: STUDENT, kind: "full_mock", status: "in_progress" }).run();
    await answer(STUDENT, new Date("2026-11-30T06:00:00Z"), "m1");
    expect((await accessSummary(STUDENT, NOW)).practiceToday).toBe(1);
    await expect(assertPracticeAllowance(STUDENT, NOW)).resolves.toBeUndefined();
    await answer(STUDENT, new Date("2026-11-30T07:00:00Z"));
    await expect(assertPracticeAllowance(STUDENT, NOW)).rejects.toMatchObject({ status: 429, code: "practice_allowance_reached" });
    expect(await accessLockFor(STUDENT, "practice", NOW)).toBe("practice_limit");
    await changeAccess(owner, STUDENT, { practicePerDay: 5 }, NOW);
    expect((await accessSummary(STUDENT, NOW)).practiceLeft).toBe(3);
    await changeAccess(owner, STUDENT, { practiceUnlimited: true }, NOW);
    expect(await accessLockFor(STUDENT, "practice", NOW)).toBeNull();
    // A visitor gets the free amount too.
    expect((await accessSummary(GUEST, NOW)).practiceLeft).toBe(2);
  });

  it("retries: their own balance (free + per started mock + given), not today's practice; a visitor needs an account", async () => {
    await saveAccessSettings(OWNER, { ...SETTINGS, freePracticePerDay: 1 }, NOW);
    const first = await answer(STUDENT, new Date("2026-11-30T05:00:00Z"));
    // Today's one practice answer is used, but the free retry is still there.
    expect(await accessLockFor(STUDENT, "practice", NOW)).toBe("practice_limit");
    expect(await accessLockFor(STUDENT, "retry", NOW)).toBeNull();
    await expect(assertRetryAllowance(STUDENT, NOW)).resolves.toBeUndefined();
    await answer(STUDENT, new Date("2026-11-30T05:10:00Z"), null, first);
    // The retry did not count as practice; the balance is now empty.
    expect((await accessSummary(STUDENT, NOW)).practiceToday).toBe(1);
    expect((await accessSummary(STUDENT, NOW)).retriesUsed).toBe(1);
    expect(await accessLockFor(STUDENT, "retry", NOW)).toBe("no_retries");
    await expect(assertRetryAllowance(STUDENT, NOW)).rejects.toMatchObject({ status: 403, code: "retry_access_needed" });
    // A started mock brings one more; a given ones add up; unlimited wins.
    await db.insert(practiceSessions).values({ id: "m1", userId: STUDENT, kind: "full_mock", status: "in_progress" }).run();
    expect((await accessSummary(STUDENT, NOW)).retriesLeft).toBe(1);
    const row = await changeAccess(owner, STUDENT, { addRetries: 4 }, NOW);
    expect(row.summary.retriesLeft).toBe(5);
    await changeAccess(owner, STUDENT, { addRetries: -10 }, NOW);
    expect((await accessSummary(STUDENT, NOW)).retriesLeft).toBe(1);
    await changeAccess(owner, STUDENT, { retriesUnlimited: true }, NOW);
    expect(await accessLockFor(STUDENT, "retry", NOW)).toBeNull();
    // Off for everyone when the owner sets both free amounts to 0 and gives none.
    await saveAccessSettings(OWNER, { ...SETTINGS, freeRetries: 0, retriesPerMock: 0 }, NOW);
    await changeAccess(owner, STUDENT, { retriesUnlimited: false }, NOW);
    expect(await accessLockFor(STUDENT, "retry", NOW)).toBe("no_retries");
    // A visitor or no identity: an account is needed.
    expect(await accessLockFor(GUEST, "retry", NOW)).toBe("retry_needs_account");
    expect(await accessLockFor(null, "retry", NOW)).toBe("retry_needs_account");
  });

  it("the settings are saved and read back; the defaults until then", async () => {
    expect(await readAccessSettings()).toEqual(SETTINGS);
    const changed = { freeMocks: 1, freePracticePerDay: 10, supportTelegram: "cefro_help", freeRetries: 0, retriesPerMock: 4 };
    await saveAccessSettings(OWNER, changed, NOW);
    expect(await readAccessSettings()).toEqual(changed);
    expect(await accessLockFor(STUDENT, "mock", NOW)).toBeNull();
  });
});

describe("the admin panel", () => {
  it("the owner by email, managers by the owner's choice, everyone else nothing", async () => {
    expect(await adminRoleOf(OWNER)).toBe("owner");
    expect(await adminRoleOf(STUDENT)).toBeNull();
    expect(await adminRoleOf(GUEST)).toBeNull();
    await changeAccess(owner, STUDENT, { accessManager: true }, NOW);
    expect(await adminRoleOf(STUDENT)).toBe("manager");
    expect((await listManagers(NOW)).map((r) => r.email)).toEqual(["aziza@example.com"]);
  });

  it("a manager gives mocks but cannot appoint managers; visitors cannot be given access", async () => {
    const manager: Admin = { userId: STUDENT, email: "aziza@example.com", role: "manager" };
    await expect(changeAccess(manager, OWNER, { accessManager: true }, NOW)).rejects.toMatchObject({ status: 403 });
    const row = await changeAccess(manager, STUDENT, { addMocks: 3 }, NOW);
    expect(row.summary.mocksLeft).toBe(3);
    await expect(changeAccess(owner, GUEST, { addMocks: 1 }, NOW)).rejects.toMatchObject({ status: 404 });
    const [line] = await recentGrants();
    expect(line).toMatchObject({ to: "aziza@example.com", by: "aziza@example.com", change: { addMocks: 3 } });
  });

  it("search finds accounts by part of the email or the name, case ignored; visitors never", async () => {
    expect((await searchStudents("AZIZA", NOW)).map((r) => r.email)).toEqual(["aziza@example.com"]);
    expect((await searchStudents("karim", NOW)).map((r) => r.email)).toEqual(["aziza@example.com"]);
    expect((await searchStudents("100%_", NOW)).length).toBe(0);
    expect((await searchStudents("", NOW)).length).toBe(2);
  });

  it("usage counts today's answers, practice and mocks", async () => {
    await answer(STUDENT, new Date("2026-11-30T05:00:00Z"));
    await answer(GUEST, new Date("2026-11-30T05:30:00Z"));
    await db.insert(practiceSessions).values({ id: "m1", userId: STUDENT, kind: "full_mock", status: "in_progress", createdAt: "2026-11-30T06:00:00.000Z" }).run();
    await answer(STUDENT, new Date("2026-11-30T06:00:00Z"), "m1");
    const { today } = await usageStats(NOW);
    expect(today).toMatchObject({ answers: 3, practiceAnswers: 2, retries: 0, mocksStarted: 1, activeUsers: 2 });
  });

  it("the routes answer 404 to anyone who is not an admin", async () => {
    expect((await searchRoute(new Request("http://localhost/api/admin/users?q=a"))).status).toBe(404);
    expect((await getSettings()).status).toBe(404);
  });
});
