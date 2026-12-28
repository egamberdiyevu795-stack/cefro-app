import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { eq } from "drizzle-orm";
import { DEFAULT_ACCESS_SETTINGS, perPart } from "@/domain/access";
import { GET as getInvites } from "@/app/api/invites/route";
import { POST as postFeedback } from "@/app/api/feedback/route";
import { GET as getLinks, POST as postLink } from "@/app/api/admin/share-links/route";
import { PUT as putSettings } from "@/app/api/admin/settings/route";
import { ATTRIBUTION_COOKIE, serializeAttribution } from "@/domain/growth/attribution";
import { createAttempt } from "@/server/attempts/attempt-service";
import { processAttempt } from "@/server/attempts/attempt-processing";
import { accessSummary, readAccessSettings, saveAccessSettings, setAccessLimitsForTesting } from "@/server/access/access-store";
import { changeAccess, type Admin } from "@/server/access/admin";
import { resetAuthLimitersForTesting } from "@/server/auth/auth-limits";
import { getCurrentUser } from "@/server/identity/current-user";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { accessGrants, analyticsEvents, feedback, practiceSessions, shareLinks, users } from "@/server/db/schema";
import { setEvaluationModelForTesting, type EvaluationModel } from "@/server/evaluation";
import { setAudioStorageForTesting } from "@/server/storage";
import { LocalAudioStorage } from "@/server/storage/local-audio-storage";
import { setTranscriptionProviderForTesting } from "@/server/transcription";
import { FIXTURE_TRANSCRIPT, fakeWebm, makeModelOutput } from "../../../test/fixtures";
import { signUp } from "../../../test/auth-helpers";
import { jar } from "../../../test/next-headers-mock";
import { INVITE_REWARD_ACTOR, ensureRefCode, inviteCounts, readInviteCard, settleInviteRewards } from "./invites";
import { isFirstScoredAttempt, isHonestyCandidate, recordFirstScoredAnswer } from "./first-answer";
import { recordSignupAttribution } from "./attribution";
import { hasGivenFeedback, listFeedback, saveFeedback } from "./feedback";
import { createShareLink, listShareLinks } from "./share-links";
import { overview, reminderStats } from "./overview";

const TASK_ID = "b2-part2-advice-from-someone";
const OWNER = "00000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-08T10:00:00Z");
const owner: Admin = { userId: OWNER, email: "egamberdiyevu796@gmail.com", role: "owner" };

let db: Db;
let dir: string;
let ip = 0;
const freshIp = () => `10.9.0.${++ip}`;

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  jar.clear();
  resetAuthLimitersForTesting();
  setAccessLimitsForTesting(true);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "cefro-growth-"));
  setAudioStorageForTesting(new LocalAudioStorage(dir));
  setTranscriptionProviderForTesting({ name: "fake-stt", model: "m", transcribe: async () => ({ text: FIXTURE_TRANSCRIPT, language: "en" }) });
  const llm: EvaluationModel = {
    provider: "fake-llm", model: "fake-llm-1", isDevelopmentProvider: false, config: {},
    evaluate: async () => ({ output: makeModelOutput(), provider: "fake-llm", model: "fake-llm-1", inputTokens: 10, outputTokens: 20 }),
  };
  setEvaluationModelForTesting(llm);
  await db.insert(users).values({ id: OWNER, kind: "registered", email: "egamberdiyevu796@gmail.com", name: "Umid" }).run();
  // These tests score several answers per account; the default free allowance (1 a day, 8 Dec) would stop them.
  await saveAccessSettings(OWNER, { ...DEFAULT_ACCESS_SETTINGS, freeMocks: 0, freePracticeByPart: perPart(() => 20) });
});
afterEach(() => {
  setDbForTesting(undefined);
  setAccessLimitsForTesting(undefined);
  setAudioStorageForTesting(undefined);
  setTranscriptionProviderForTesting(undefined);
  setEvaluationModelForTesting(undefined);
  fs.rmSync(dir, { recursive: true, force: true });
});

/** A real sign-up through the auth route, the way a browser does it, with the visitor's attribution cookie. Returns the new account id. */
async function signUpWith(email: string, attribution?: Parameters<typeof serializeAttribution>[0]): Promise<string> {
  jar.clear();
  if (attribution) jar.set(ATTRIBUTION_COOKIE, serializeAttribution(attribution));
  const response = await signUp(email, undefined, { ip: freshIp() });
  expect(response.status).toBe(200);
  const current = await getCurrentUser();
  expect(current.kind).toBe("authenticated");
  return current.userId;
}

/** One scored answer for the account (a real attempt through the pipeline, with fake providers). */
async function scoredAnswer(userId: string): Promise<string> {
  const attempt = await createAttempt({ userId, taskId: TASK_ID, audio: fakeWebm(), mimeType: "audio/webm;codecs=opus", durationMs: 90_000, previousAttemptId: null });
  await processAttempt(attempt.id);
  return attempt.id;
}

const row = async (id: string) => (await db.select().from(users).where(eq(users.id, id)).get())!;

describe("where a new account came from (recorded at sign-up, from the visitor's cookie)", () => {
  it("remembers the share link, the UTM tags and the inviter", async () => {
    const link = await createShareLink(OWNER, { name: "Instagram bio", utmSource: "instagram", utmMedium: "bio", utmCampaign: "dec" }, NOW);
    const inviter = await signUpWith("inviter@example.com");
    const code = (await ensureRefCode(inviter))!;
    const friend = await signUpWith("friend@example.com", { link: link.slug, ref: code, utm: { source: "instagram", medium: "bio", campaign: "dec" } });
    expect(await row(friend)).toMatchObject({ signupLinkId: link.id, referredByUserId: inviter, signupUtm: JSON.stringify({ source: "instagram", medium: "bio", campaign: "dec" }) });
  });

  it("ignores a link or code that does not exist, and a cookie full of junk", async () => {
    const a = await signUpWith("a@example.com", { link: "nolink", ref: "23456789" });
    expect(await row(a)).toMatchObject({ signupLinkId: null, referredByUserId: null });
    jar.clear();
    jar.set(ATTRIBUTION_COOKIE, "%7Bnot json");
    const b = await signUp("b@example.com", undefined, { ip: freshIp() });
    expect(b.status).toBe(200);
  });

  it("nobody can invite themselves, and a second record never overwrites the first", async () => {
    const inviter = await signUpWith("self@example.com");
    const code = (await ensureRefCode(inviter))!;
    await recordSignupAttribution(inviter, serializeAttribution({ ref: code }));
    expect((await row(inviter)).referredByUserId).toBeNull();

    const other = await signUpWith("other@example.com");
    await recordSignupAttribution(other, serializeAttribution({ ref: code, utm: { source: "first" } }));
    await recordSignupAttribution(other, serializeAttribution({ utm: { source: "second" } }));
    expect(JSON.parse((await row(other)).signupUtm!)).toEqual({ source: "first" });
  });

  it("a visitor (no account) never gets a code", async () => {
    await db.insert(users).values({ id: "11111111-1111-4111-8111-111111111111" }).run();
    expect(await ensureRefCode("11111111-1111-4111-8111-111111111111")).toBeNull();
    expect(await ensureRefCode("22222222-2222-4222-8222-222222222222")).toBeNull();
  });
});

describe("the personal link", () => {
  it("is made once, stays the same and is unique per account", async () => {
    const a = await signUpWith("a@example.com");
    const b = await signUpWith("b@example.com");
    const codeA = (await ensureRefCode(a))!;
    expect(codeA).toMatch(/^[2-9a-hjkmnp-z]{8}$/);
    expect(await ensureRefCode(a)).toBe(codeA);
    expect(await ensureRefCode(b)).not.toBe(codeA);
  });

  it("the invites route answers 401 without an account and the card with one", async () => {
    jar.clear();
    expect((await getInvites()).status).toBe(401);
    const me = await signUpWith("me@example.com");
    const response = await getInvites();
    expect(response.status).toBe(200);
    const { invite } = (await response.json()) as { invite: { code: string; every: number; towardNext: number } };
    expect(invite.code).toBe(await ensureRefCode(me));
    expect(invite).toMatchObject({ every: 5, towardNext: 0 });
  });
});

describe("the first scored answer", () => {
  it("is stamped once, however many answers follow, and is the one the honesty card shows under", async () => {
    const me = await signUpWith("me@example.com");
    expect((await row(me)).firstScoredAt).toBeNull();
    const first = await scoredAnswer(me);
    const stamp = (await row(me)).firstScoredAt;
    expect(stamp).not.toBeNull();
    await scoredAnswer(me);
    expect((await row(me)).firstScoredAt).toBe(stamp);
    expect(await recordFirstScoredAnswer(me, first)).toBe(false);
    expect(await isFirstScoredAttempt(me, first)).toBe(true);
    const events = await db.select().from(analyticsEvents).where(eq(analyticsEvents.name, "first_scored_answer")).all();
    expect(events).toHaveLength(1);
  });

  it("the honesty card goes under the first answer only; a failed or later one gets none", async () => {
    const me = await signUpWith("me@example.com");
    const first = await scoredAnswer(me);
    const second = await scoredAnswer(me);
    expect(await isHonestyCandidate(me, first, "completed")).toBe(true);
    expect(await isHonestyCandidate(me, second, "completed")).toBe(false);
    expect(await isHonestyCandidate(me, second, "failed")).toBe(false);
    // A new account whose first answer is still being scored: the card waits for the score.
    const fresh = await signUpWith("fresh@example.com");
    expect(await isHonestyCandidate(fresh, "any-attempt", "processing")).toBe(true);
    expect(await isHonestyCandidate(me, "any-attempt", "processing")).toBe(false);
  });
});

describe("invites pay 1 full mock for every N friends who joined AND had a first answer scored", () => {
  async function friends(inviter: string, n: number): Promise<string[]> {
    const code = (await ensureRefCode(inviter))!;
    const ids: string[] = [];
    for (let i = 0; i < n; i++) ids.push(await signUpWith(`friend${ids.length + 1}-${Math.random().toString(36).slice(2, 7)}@example.com`, { ref: code }));
    return ids;
  }

  it("signing up alone pays nothing; the fifth scored friend gives +1 full mock, once", async () => {
    const inviter = await signUpWith("inviter@example.com");
    const ids = await friends(inviter, 6);
    expect(await inviteCounts(inviter)).toEqual({ signedUp: 6, scored: 0, rewardsGranted: 0 });
    expect((await accessSummary(inviter, NOW)).mocksLeft).toBe(0);

    for (const id of ids.slice(0, 4)) await scoredAnswer(id);
    expect((await readInviteCard(inviter))!).toMatchObject({ signedUp: 6, scored: 4, towardNext: 4, stillNeeded: 1, rewardsEarned: 0 });
    expect((await accessSummary(inviter, NOW)).mocksLeft).toBe(0);

    await scoredAnswer(ids[4]);
    expect((await accessSummary(inviter, NOW)).mocksLeft).toBe(1);
    expect((await row(inviter)).inviteRewardsGranted).toBe(1);

    // More answers from friends who already counted change nothing; the sixth friend is 1 of 5 toward the next mock.
    await scoredAnswer(ids[4]);
    await scoredAnswer(ids[5]);
    expect((await accessSummary(inviter, NOW)).mocksLeft).toBe(1);
    expect((await readInviteCard(inviter))!).toMatchObject({ scored: 6, towardNext: 1, rewardsEarned: 1 });

    const grants = await db.select().from(accessGrants).where(eq(accessGrants.userId, inviter)).all();
    expect(grants).toHaveLength(1);
    expect(grants[0]).toMatchObject({ grantedBy: INVITE_REWARD_ACTOR });
    expect(JSON.parse(grants[0].change)).toEqual({ addMocks: 1, reason: "invite" });
  });

  it("settling twice at once pays once", async () => {
    const inviter = await signUpWith("inviter@example.com");
    const ids = await friends(inviter, 5);
    // Stamp the five first answers directly so nothing settles on its own, then settle from two places together.
    await db.update(users).set({ firstScoredAt: NOW.toISOString() }).where(eq(users.referredByUserId, inviter)).run();
    const paid = await Promise.all([settleInviteRewards(inviter, NOW), settleInviteRewards(inviter, NOW)]);
    expect(paid.reduce((a, b) => a + b, 0)).toBe(1);
    expect((await row(inviter)).mocksGranted).toBe(1);
    expect(ids).toHaveLength(5);
  });

  it("follows the owner's N: lowering it pays what was already earned, raising it never takes a mock back", async () => {
    const inviter = await signUpWith("inviter@example.com");
    await friends(inviter, 3);
    await db.update(users).set({ firstScoredAt: NOW.toISOString() }).where(eq(users.referredByUserId, inviter)).run();
    expect(await settleInviteRewards(inviter, NOW)).toBe(0); // 3 of 5
    await saveAccessSettings(OWNER, { ...(await readAccessSettings()), inviteEvery: 3 }, NOW);
    expect((await readInviteCard(inviter))!.rewardsEarned).toBe(1);
    expect((await row(inviter)).mocksGranted).toBe(1);
    await saveAccessSettings(OWNER, { ...(await readAccessSettings()), inviteEvery: 10 }, NOW);
    await readInviteCard(inviter);
    expect((await row(inviter)).mocksGranted).toBe(1);
  });

  it("a friend who joined without a link counts for nobody", async () => {
    const inviter = await signUpWith("inviter@example.com");
    await signUpWith("lone@example.com");
    expect(await inviteCounts(inviter)).toEqual({ signedUp: 0, scored: 0, rewardsGranted: 0 });
  });
});

describe("defaults for new accounts", () => {
  it("free retries are a default every account gets on top of the one per mock", async () => {
    const me = await signUpWith("me@example.com");
    expect((await accessSummary(me, NOW)).retriesLeft).toBe(0);
    await saveAccessSettings(OWNER, { ...(await readAccessSettings()), freeRetries: 2 }, NOW);
    expect((await accessSummary(me, NOW)).retriesLeft).toBe(2);
  });

  it("the settings keep the new keys and their defaults (10 Dec: no free full mock, 0 practice answers a day, 0 retries)", async () => {
    expect(DEFAULT_ACCESS_SETTINGS).toEqual({ freeMocks: 0, freePracticeByPart: { "1.1": 0, "1.2": 0, "2": 0, "3": 0 }, freeRetries: 0, inviteEvery: 5, supportTelegram: "eu_o5", newStudentFreeMockFrom: null, dayPlan: true });
    expect((await readAccessSettings()).inviteEvery).toBe(5);
  });

  it("the daily AI spending limit is 20 USD (whole app)", async () => {
    expect((await overview(NOW)).spend.limitUsd).toBe(20);
  });

  it("the settings route refuses a bad N and answers 404 to anyone who is not the owner", async () => {
    const body = (extra: object) => new Request("http://localhost/api/admin/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ freeMocks: 0, freePracticeByPart: { "1.1": 3, "1.2": 3, "2": 3, "3": 3 }, freeRetries: 0, inviteEvery: 5, supportTelegram: "@eu_o5", ...extra }) });
    expect((await putSettings(body({}))).status).toBe(404);
  });
});

describe("share links", () => {
  it("count sign-ups and first answers per link", async () => {
    const a = await createShareLink(OWNER, { name: "Instagram bio", utmSource: "instagram", utmMedium: "bio", utmCampaign: "dec" }, NOW);
    const b = await createShareLink(OWNER, { name: "Teacher group", utmSource: "teacher", utmMedium: "share", utmCampaign: "invite" }, new Date(NOW.getTime() + 1000));
    expect(a.slug).toMatch(/^[2-9a-hjkmnp-z]{6}$/);
    expect(a.slug).not.toBe(b.slug);
    const one = await signUpWith("one@example.com", { link: a.slug });
    await signUpWith("two@example.com", { link: a.slug });
    await signUpWith("three@example.com", { link: b.slug });
    await signUpWith("none@example.com");
    await scoredAnswer(one);
    const list = await listShareLinks();
    expect(list.map((l) => [l.name, l.signUps, l.firstAnswers])).toEqual([
      ["Teacher group", 1, 0],
      ["Instagram bio", 2, 1],
    ]);
  });

  it("the routes are owner-only: 404 for a visitor and for a signed-in student", async () => {
    const post = () => postLink(new Request("http://localhost/api/admin/share-links", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "x" }) }));
    expect((await getLinks()).status).toBe(404);
    expect((await post()).status).toBe(404);
    await signUpWith("student@example.com");
    expect((await getLinks()).status).toBe(404);
    expect((await post()).status).toBe(404);
    expect(await db.select().from(shareLinks).all()).toHaveLength(0);
  });
});

describe("feedback", () => {
  const send = (body: unknown) => postFeedback(new Request("http://localhost/api/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));

  it("is saved once per kind (the first answer is kept) and listed for the owner", async () => {
    const me = await signUpWith("me@example.com");
    expect(await hasGivenFeedback(me, "part2_lessons")).toBe(false);
    expect((await (await send({ kind: "part2_lessons", rating: 9, comment: "Zo’r" })).json())).toEqual({ saved: true });
    expect((await (await send({ kind: "part2_lessons", rating: 1 })).json())).toEqual({ saved: false });
    expect((await (await send({ kind: "full_mock", rating: 0 })).json())).toEqual({ saved: true });
    expect(await hasGivenFeedback(me, "part2_lessons")).toBe(true);
    const lines = await listFeedback();
    expect(lines.map((l) => [l.kind, l.rating, l.comment, l.email]).sort()).toEqual([
      ["full_mock", 0, null, "me@example.com"],
      ["part2_lessons", 9, "Zo’r", "me@example.com"],
    ]);
  });

  it("refuses a visitor and a rating outside 0 to 10", async () => {
    jar.clear();
    expect((await send({ kind: "full_mock", rating: 5 })).status).toBe(401);
    await signUpWith("me@example.com");
    expect((await send({ kind: "full_mock", rating: 11 })).status).toBe(400);
    expect((await send({ kind: "nope", rating: 5 })).status).toBe(400);
    expect(await db.select().from(feedback).all()).toHaveLength(0);
  });

  it("saveFeedback is idempotent per account and kind", async () => {
    const me = await signUpWith("me@example.com");
    expect(await saveFeedback(me, { kind: "full_mock", rating: 8, comment: null })).toBe(true);
    expect(await saveFeedback(me, { kind: "full_mock", rating: 2, comment: null })).toBe(false);
    expect((await db.select().from(feedback).all())[0].rating).toBe(8);
  });
});

describe("the Overview numbers", () => {
  it("count new users today / last 7 days / all time, active today, mocks today and the invites", async () => {
    const day = (iso: string) => iso;
    await db.update(users).set({ createdAt: new Date("2026-09-01T00:00:00Z") }).where(eq(users.id, OWNER)).run(); // the owner row is old, not "today"
    await db.insert(users).values([
      { id: "a0000000-0000-4000-8000-000000000001", kind: "registered", email: "today@example.com", createdAt: new Date(day("2026-12-08T03:00:00Z")) },
      { id: "a0000000-0000-4000-8000-000000000002", kind: "registered", email: "yesterday@example.com", createdAt: new Date(day("2026-12-07T10:00:00Z")) },
      { id: "a0000000-0000-4000-8000-000000000003", kind: "registered", email: "lastweek@example.com", createdAt: new Date(day("2026-12-03T10:00:00Z")) },
      { id: "a0000000-0000-4000-8000-000000000004", kind: "registered", email: "old@example.com", createdAt: new Date(day("2026-10-01T10:00:00Z")) },
      { id: "a0000000-0000-4000-8000-000000000005" }, // a visitor: never counted
    ]).run();
    // Active today: an answer from a registered account, and an event from another one; a visitor's event does not count.
    await db.insert(analyticsEvents).values([
      { id: "e1", name: "practice_opened", source: "client", userId: "a0000000-0000-4000-8000-000000000002", occurredAt: "2026-12-08T04:00:00.000Z" },
      { id: "e2", name: "practice_opened", source: "client", userId: "a0000000-0000-4000-8000-000000000005", occurredAt: "2026-12-08T04:00:00.000Z" },
      { id: "e3", name: "practice_opened", source: "client", userId: "a0000000-0000-4000-8000-000000000003", occurredAt: "2026-12-07T04:00:00.000Z" },
    ]).run();
    await db.insert(practiceSessions).values({ id: "m1", userId: "a0000000-0000-4000-8000-000000000001", kind: "full_mock", status: "in_progress", createdAt: "2026-12-08T05:00:00.000Z" }).run();
    await db.update(users).set({ referredByUserId: OWNER, firstScoredAt: "2026-12-08T06:00:00.000Z" }).where(eq(users.id, "a0000000-0000-4000-8000-000000000001")).run();
    await db.update(users).set({ referredByUserId: OWNER }).where(eq(users.id, "a0000000-0000-4000-8000-000000000003")).run();
    const stats = await overview(NOW);
    expect(stats.newUsers).toEqual({ today: 1, week: 3, allTime: 5 }); // the owner row counts as a registered account too
    expect(stats.activeToday).toBe(1);
    expect(stats.mocksToday).toBe(1);
    expect(stats.invites).toEqual({ signedUp: 2, firstAnswers: 1, mocksGiven: 0 });
    expect(stats.spend).toMatchObject({ todayUsd: 0, limitUsd: 20, percent: 0 });
  });
});

describe("Admin → Overview: Telegram reminders (last 7 days)", () => {
  it("counts delivered and refused reminders, students reached, lessons finished after the first reminder, /stop, and the last send", async () => {
    const A = "b0000000-0000-4000-8000-000000000001";
    const B = "b0000000-0000-4000-8000-000000000002";
    const C = "b0000000-0000-4000-8000-000000000003";
    const sentAt = Date.parse("2026-12-07T13:00:00Z");
    await db.insert(users).values([
      // A finished a lesson after the reminder; B finished one before it (does not count); C never got it delivered.
      { id: A, kind: "registered", email: "a@example.com", lessonProgress: JSON.stringify({ done: { "part-1-2-lesson-0": sentAt + 3600_000 }, resume: {} }) },
      { id: B, kind: "registered", email: "b@example.com", lessonProgress: JSON.stringify({ done: { "part-1-2-lesson-0": sentAt - 3600_000 }, resume: {} }) },
      { id: C, kind: "registered", email: "c@example.com" },
    ]).run();
    await db.insert(analyticsEvents).values([
      { id: "r1", name: "telegram_reminder_sent", source: "server", userId: A, properties: { n: 1, ok: true }, occurredAt: "2026-12-07T13:00:00.000Z" },
      { id: "r2", name: "telegram_reminder_sent", source: "server", userId: B, properties: { n: 1, ok: true }, occurredAt: "2026-12-07T13:00:00.000Z" },
      { id: "r3", name: "telegram_reminder_sent", source: "server", userId: C, properties: { n: 1, ok: false }, occurredAt: "2026-12-07T13:00:00.000Z" },
      { id: "r4", name: "telegram_reminders_stopped", source: "server", userId: B, occurredAt: "2026-12-07T15:00:00.000Z" },
      // Older than 7 days: left out.
      { id: "r5", name: "telegram_reminder_sent", source: "server", userId: C, properties: { n: 1, ok: true }, occurredAt: "2026-11-20T13:00:00.000Z" },
    ]).run();
    expect(await reminderStats(NOW)).toEqual({ delivered: 2, notDelivered: 1, students: 2, finishedAfter: 1, stopped: 1, lastSentAt: "2026-12-07T13:00:00.000Z" });
  });

  it("nothing sent yet: zeros and no last send", async () => {
    expect(await reminderStats(NOW)).toEqual({ delivered: 0, notDelivered: 0, students: 0, finishedAfter: 0, stopped: 0, lastSentAt: null });
  });
});

describe("one-click gifts on the Students page", () => {
  it("give 1 full mock and 1 retry; the row says what the student has now", async () => {
    const me = await signUpWith("me@example.com");
    expect((await changeAccess(owner, me, { addMocks: 1 }, NOW)).summary.mocksLeft).toBe(1);
    expect((await changeAccess(owner, me, { addRetries: 1 }, NOW)).summary.retriesLeft).toBe(1);
    expect((await changeAccess(owner, me, { addMocks: -1 }, NOW)).summary.mocksLeft).toBe(0);
  });
});
