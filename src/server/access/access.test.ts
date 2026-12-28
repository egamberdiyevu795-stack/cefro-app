import { isOnlyFreeMock } from "@/domain/access";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { GET as getSettings } from "@/app/api/admin/settings/route";
import { GET as searchRoute } from "@/app/api/admin/users/route";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { practiceSessions, speakingAttempts, speakingTasks, users } from "@/server/db/schema";
import { lesson7AiOn } from "./access-store";
import { startOrResumeMock } from "@/server/sessions/mock-service";
import { jar } from "../../../test/next-headers-mock";
import {
  accessLockFor,
  accessSummary,
  assertCanStartMock,
  assertPracticeAllowance,
  chargeForScoring,
  readAccessSettings,
  saveAccessSettings,
  setAccessLimitsForTesting,
  needsTelegram,
} from "./access-store";
import { getEnv } from "@/server/config/env";
import { perPart } from "@/domain/access";
import { adminRoleOf, changeAccess, listLesson7Ai, listManagers, recentGrants, searchStudents, usageStats, type Admin } from "./admin";

const OWNER = "o0o0o0o0-o0o0-4o0o-8o0o-o0o0o0o0o0o0".replace(/o/g, "0");
const STUDENT = "s1s1s1s1-s1s1-4s1s-8s1s-s1s1s1s1s1s1".replace(/s/g, "1");
const GUEST = "g2g2g2g2-g2g2-4g2g-8g2g-g2g2g2g2g2g2".replace(/g/g, "2");
const NOW = new Date("2026-11-30T10:00:00Z"); // 15:00 in Tashkent
const owner: Admin = { userId: OWNER, email: "egamberdiyevu796@gmail.com", role: "owner" };
let db: Db;
let n = 0;

/** Real tasks of each part (the daily allowance is counted per part). */
const TASK = { "1.1": "a2-part1-1-questions", "1.2": "b1-part1-2-shopping", "2": "b2-part2-advice-from-someone", "3": "c1-part3-social-media-under-16" } as const;

async function answer(userId: string, at: Date, sessionId: string | null = null, taskId: string = TASK["2"]) {
  n += 1;
  await db.insert(speakingAttempts).values({ id: `a${n}`, userId, sessionId, taskId, taskVersion: 1, attemptNumber: n, status: "completed", createdAt: at.toISOString(), updatedAt: at.toISOString() }).run();
}

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
  setAccessLimitsForTesting(true);
  await db.insert(users).values([
    { id: OWNER, kind: "registered", email: "egamberdiyevu796@gmail.com", name: "Umid" },
    // Made before 10 Dec, when new email-only accounts started to need a Telegram sign-in for free allowances.
    { id: STUDENT, kind: "registered", email: "aziza@example.com", name: "Aziza Karimova", createdAt: new Date("2026-11-01T00:00:00Z") },
    { id: GUEST },
  ]).run();
  await db.insert(speakingTasks).values([
    { id: TASK["1.1"], version: 1, level: "A2", part: 1, title: "T", content: {} },
    { id: TASK["1.2"], version: 1, level: "B1", part: 1, title: "T", content: {} },
    { id: TASK["2"], version: 1, level: "B2", part: 2, title: "T", content: {} },
    { id: TASK["3"], version: 1, level: "C1", part: 3, title: "T", content: {} },
  ]).run();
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

  it("mocks: none free by default (owner, 10 Dec), a free one set by the owner is open; with none free, a given one can be started once, then the next is refused; a visitor needs an account", async () => {
    expect(await accessLockFor(STUDENT, "mock", NOW)).toBe("no_mocks");
    expect(await accessLockFor(STUDENT, { practice: "2" }, NOW)).toBe("practice_limit"); // no free practice answers a day
    await saveAccessSettings(OWNER, { freeMocks: 1, freePracticeByPart: perPart(() => 0), freeRetries: 0, inviteEvery: 5, supportTelegram: "eu_o5", newStudentFreeMockFrom: null, dayPlan: true }, NOW);
    expect(await accessLockFor(STUDENT, "mock", NOW)).toBeNull();
    await saveAccessSettings(OWNER, { freeMocks: 0, freePracticeByPart: perPart(() => 0), freeRetries: 0, inviteEvery: 5, supportTelegram: "eu_o5", newStudentFreeMockFrom: null, dayPlan: true }, NOW);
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
    await saveAccessSettings(OWNER, { freeMocks: 0, freePracticeByPart: { "1.1": 2, "1.2": 2, "2": 2, "3": 2 }, freeRetries: 0, inviteEvery: 5, supportTelegram: "eu_o5", newStudentFreeMockFrom: null, dayPlan: true }, NOW);
    await answer(STUDENT, new Date("2026-11-29T18:30:00Z")); // yesterday in Tashkent (23:30)
    await answer(STUDENT, new Date("2026-11-30T05:00:00Z"));
    await db.insert(practiceSessions).values({ id: "m1", userId: STUDENT, kind: "full_mock", status: "in_progress" }).run();
    await answer(STUDENT, new Date("2026-11-30T06:00:00Z"), "m1");
    expect((await accessSummary(STUDENT, NOW)).practiceToday).toBe(1);
    await expect(assertPracticeAllowance(STUDENT, "2", NOW)).resolves.toBeUndefined();
    await answer(STUDENT, new Date("2026-11-30T07:00:00Z"));
    await expect(assertPracticeAllowance(STUDENT, "2", NOW)).rejects.toMatchObject({ status: 429, code: "practice_allowance_reached" });
    expect(await accessLockFor(STUDENT, { practice: "2" }, NOW)).toBe("practice_limit");
    // Part 2 used up does not touch the other parts.
    expect(await accessLockFor(STUDENT, { practice: "1.1" }, NOW)).toBeNull();
    await changeAccess(owner, STUDENT, { practicePerDay: 5 }, NOW);
    expect((await accessSummary(STUDENT, NOW)).practiceLeft).toBe(3);
    expect((await accessSummary(STUDENT, NOW)).practiceLeftByPart["1.1"]).toBe(3);
    await changeAccess(owner, STUDENT, { practiceUnlimited: true }, NOW);
    expect(await accessLockFor(STUDENT, { practice: "2" }, NOW)).toBeNull();
    // A visitor gets the free amount too.
    expect((await accessSummary(GUEST, NOW)).practiceLeftByPart["2"]).toBe(2);
  });

  it("practice per part: Part 1.1 free and Part 1.2 not; each part is counted on its own", async () => {
    await saveAccessSettings(OWNER, { freeMocks: 0, freePracticeByPart: { "1.1": 1, "1.2": 0, "2": 0, "3": 2 }, freeRetries: 0, inviteEvery: 5, supportTelegram: "eu_o5", newStudentFreeMockFrom: null, dayPlan: true }, NOW);
    expect(await accessLockFor(STUDENT, { practice: "1.1" }, NOW)).toBeNull();
    expect(await accessLockFor(STUDENT, { practice: "1.2" }, NOW)).toBe("practice_limit");
    expect(await accessLockFor(STUDENT, { practice: "2" }, NOW)).toBe("practice_limit");
    await answer(STUDENT, new Date("2026-11-30T05:00:00Z"), null, TASK["1.1"]);
    expect(await accessLockFor(STUDENT, { practice: "1.1" }, NOW)).toBe("practice_limit");
    await answer(STUDENT, new Date("2026-11-30T05:10:00Z"), null, TASK["3"]);
    expect(await accessLockFor(STUDENT, { practice: "3" }, NOW)).toBeNull();
    const summary = await accessSummary(STUDENT, NOW);
    expect(summary.practiceLeftByPart).toEqual({ "1.1": 0, "1.2": 0, "2": 0, "3": 1 });
    expect([summary.practiceToday, summary.practicePerDay, summary.practiceLeft]).toEqual([2, 3, 1]);
  });

  it("the settings are saved and read back; the defaults until then", async () => {
    expect(await readAccessSettings()).toEqual({ freeMocks: 0, freePracticeByPart: { "1.1": 0, "1.2": 0, "2": 0, "3": 0 }, freeRetries: 0, inviteEvery: 5, supportTelegram: "eu_o5", newStudentFreeMockFrom: null, dayPlan: true });
    const next = { freeMocks: 1, freePracticeByPart: { "1.1": 10, "1.2": 0, "2": 3, "3": 1 }, freeRetries: 0, inviteEvery: 5, supportTelegram: "cefro_help", newStudentFreeMockFrom: "2026-11-30T00:00:00.000Z", dayPlan: true };
    await saveAccessSettings(OWNER, next, NOW);
    expect(await readAccessSettings()).toEqual(next);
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
    expect(row.summary.mocksLeft).toBe(3); // 3 given, none free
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
    expect(today).toMatchObject({ answers: 3, practiceAnswers: 2, mocksStarted: 1, activeUsers: 2 });
  });

  it("the routes answer 404 to anyone who is not an admin", async () => {
    expect((await searchRoute(new Request("http://localhost/api/admin/users?q=a"))).status).toBe(404);
    expect((await getSettings()).status).toBe(404);
  });
});

describe("single-part tests given for one part (owner, 26 Dec)", () => {
  const paid = async (paidWith: "part_test" | "practice", taskId: string, status: "completed" | "failed" = "completed") => {
    n += 1;
    await db.insert(speakingAttempts).values({ id: `p${n}`, userId: STUDENT, taskId, taskVersion: 1, attemptNumber: n, status, paidWith, createdAt: NOW.toISOString(), updatedAt: NOW.toISOString() }).run();
  };
  const charge = (part: "1.1" | "1.2" | "2" | "3") => chargeForScoring({ userId: STUDENT, part, mockSession: false, previousPaidWith: null, lesson8: false }, NOW);

  it("opens only that part, is used after the daily free ones, a failed scoring gives it back, and runs out", async () => {
    expect(await accessLockFor(STUDENT, { practice: "2" }, NOW)).toBe("practice_limit");
    const row = await changeAccess(owner, STUDENT, { addPartTests: { part: "2", n: 1 } }, NOW);
    await changeAccess(owner, STUDENT, { addPartTests: { part: "2", n: 1 } }, NOW);
    expect(row.summary.partTestsLeft).toEqual({ "1.1": 0, "1.2": 0, "2": 1, "3": 0 });
    expect((await accessSummary(STUDENT, NOW)).partTestsLeft["2"]).toBe(2);
    expect(await accessLockFor(STUDENT, { practice: "2" }, NOW)).toBeNull();
    expect(await accessLockFor(STUDENT, { practice: "3" }, NOW)).toBe("practice_limit");
    expect(await charge("2")).toEqual({ paidWith: "part_test", retryPlan: null });
    await expect(charge("3")).rejects.toMatchObject({ status: 429 });

    await paid("part_test", TASK["2"]);
    await paid("part_test", TASK["2"], "failed");
    expect((await accessSummary(STUDENT, NOW)).partTestsLeft["2"]).toBe(1);
    await paid("part_test", TASK["2"]);
    expect((await accessSummary(STUDENT, NOW)).partTestsLeft["2"]).toBe(0);
    expect(await accessLockFor(STUDENT, { practice: "2" }, NOW)).toBe("practice_limit");
  });

  it("the daily free answer of that part is used first", async () => {
    await saveAccessSettings(OWNER, { freeMocks: 0, freePracticeByPart: { "1.1": 0, "1.2": 0, "2": 1, "3": 0 }, freeRetries: 0, inviteEvery: 5, supportTelegram: "eu_o5", newStudentFreeMockFrom: null, dayPlan: true }, NOW);
    await changeAccess(owner, STUDENT, { addPartTests: { part: "2", n: 1 } }, NOW);
    expect(await charge("2")).toEqual({ paidWith: "practice", retryPlan: null });
    await paid("practice", TASK["2"]);
    expect(await charge("2")).toEqual({ paidWith: "part_test", retryPlan: null });
  });

  it("can be taken back (never below zero), a manager may give them, and each change is logged", async () => {
    const manager: Admin = { userId: OWNER, email: "m@example.com", role: "manager" };
    await changeAccess(manager, STUDENT, { addPartTests: { part: "1.2", n: 1 } }, NOW);
    let row = await changeAccess(owner, STUDENT, { addPartTests: { part: "1.2", n: -1 } }, NOW);
    expect(row.summary.partTestsLeft["1.2"]).toBe(0);
    row = await changeAccess(owner, STUDENT, { addPartTests: { part: "1.2", n: -1 } }, NOW);
    expect(row.summary.partTestsLeft["1.2"]).toBe(0);
    const [stored] = await db.select({ g: users.partTests12 }).from(users).where(eq(users.id, STUDENT)).all();
    expect(stored.g).toBe(0);
    expect((await recentGrants()).map((g) => g.change.addPartTests)).toContainEqual({ part: "1.2", n: 1 });
  });
});

describe("AI-scored lesson 7 (the owner's switch)", () => {
  it("is off by default, the owner switches it on and off per student, it is logged and listed", async () => {
    expect(await lesson7AiOn(STUDENT)).toBe(false);
    expect(await lesson7AiOn(null)).toBe(false);
    expect(await listLesson7Ai(NOW)).toEqual([]);
    const row = await changeAccess(owner, STUDENT, { lesson7Ai: true }, NOW);
    expect(row.lesson7Ai).toBe(true);
    expect(await lesson7AiOn(STUDENT)).toBe(true);
    expect((await listLesson7Ai(NOW)).map((r) => r.email)).toEqual(["aziza@example.com"]);
    const [line] = await recentGrants();
    expect(line.change).toEqual({ lesson7Ai: true });
    await changeAccess(owner, STUDENT, { lesson7Ai: false }, NOW);
    expect(await lesson7AiOn(STUDENT)).toBe(false);
    expect(await listLesson7Ai(NOW)).toEqual([]);
  });

  it("an access manager cannot switch it", async () => {
    const manager: Admin = { userId: STUDENT, email: "aziza@example.com", role: "manager" };
    await expect(changeAccess(manager, STUDENT, { lesson7Ai: true }, NOW)).rejects.toMatchObject({ status: 403 });
    expect(await lesson7AiOn(STUDENT)).toBe(false);
  });
});

describe("Telegram login (TELEGRAM_LOGIN on)", () => {
  const env = getEnv() as { TELEGRAM_LOGIN: "on" | "off"; TELEGRAM_BOT_TOKEN?: string };
  const saved = { login: env.TELEGRAM_LOGIN, token: env.TELEGRAM_BOT_TOKEN };
  beforeEach(() => {
    env.TELEGRAM_LOGIN = "on";
    env.TELEGRAM_BOT_TOKEN = "123:test";
  });
  afterEach(() => {
    env.TELEGRAM_LOGIN = saved.login;
    env.TELEGRAM_BOT_TOKEN = saved.token;
  });

  it("free allowances need a Telegram sign-in for new accounts; older accounts and Telegram accounts keep them", () => {
    const newDate = new Date("2026-12-11T00:00:00Z");
    expect(needsTelegram({ telegramId: null, createdAt: newDate })).toBe(true);
    expect(needsTelegram({ telegramId: "42", createdAt: newDate })).toBe(false);
    expect(needsTelegram({ telegramId: null, createdAt: new Date("2026-12-01T00:00:00Z") })).toBe(false);
    env.TELEGRAM_LOGIN = "off";
    expect(needsTelegram({ telegramId: null, createdAt: newDate })).toBe(false);
  });

  it("a new email-only account gets no free practice and is asked to sign in with Telegram; after it does, the free answer is back", async () => {
    await saveAccessSettings(OWNER, { ...(await readAccessSettings()), freePracticeByPart: { "1.1": 1, "1.2": 1, "2": 1, "3": 1 } }, NOW);
    await db.insert(users).values({ id: "n3n3n3n3-n3n3-4n3n-8n3n-n3n3n3n3n3n3".replace(/n/g, "3"), kind: "registered", email: "new@example.com", createdAt: new Date("2026-12-11T00:00:00Z") }).run();
    const fresh = "33333333-3333-4333-8333-333333333333";
    expect(await accessLockFor(fresh, { practice: "2" }, NOW)).toBe("telegram_needed");
    await expect(assertPracticeAllowance(fresh, "2", NOW)).rejects.toMatchObject({ status: 403, code: "telegram_needed" });
    await db.update(users).set({ telegramId: "777" }).where(eq(users.id, fresh)).run();
    expect(await accessLockFor(fresh, { practice: "2" }, NOW)).toBeNull();
    // An account made before the switch-over is not touched.
    expect(await accessLockFor(STUDENT, { practice: "2" }, NOW)).toBeNull();
  });
});

describe("is trying again paid? (owner, 27 Dec)", () => {
  it("one free mock: yes; two left, none left, unlimited, or a mock given or bought: no", () => {
    expect(isOnlyFreeMock(1, { mocksGranted: 0 })).toBe(true);
    for (const [left, mocksGranted] of [[2, 0], [0, 0], ["unlimited", 0], [1, 1]] as const) expect(isOnlyFreeMock(left, { mocksGranted })).toBe(false);
  });
});
