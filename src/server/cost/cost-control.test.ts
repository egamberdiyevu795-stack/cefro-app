import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Cost control as in production: scoring needs an account, and a small daily budget so a test can reach it.
vi.hoisted(() => {
  process.env.SCORING_ACCOUNT_REQUIRED = "on";
  process.env.DAILY_SPEND_LIMIT_USD = "0.05";
});

import { DEFAULT_ACCESS_SETTINGS, perPart } from "@/domain/access";
import { accessSummary, assertCanStartMock, retryNoteFor, saveAccessSettings, setAccessLimitsForTesting } from "@/server/access/access-store";
import { changeAccess, type Admin } from "@/server/access/admin";
import { processAttempt } from "@/server/attempts/attempt-processing";
import { createAttempt } from "@/server/attempts/attempt-service";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { aiCalls, practiceSessions, recordings, speakingAttempts, users } from "@/server/db/schema";
import { setEvaluationModelForTesting, type EvaluationModel } from "@/server/evaluation";
import { setAudioStorageForTesting } from "@/server/storage";
import { LocalAudioStorage } from "@/server/storage/local-audio-storage";
import { setTranscriptionProviderForTesting, type TranscriptionProvider } from "@/server/transcription";
import { FIXTURE_TRANSCRIPT, fakeWebm, makeModelOutput } from "../../../test/fixtures";
import { aiCallCost, recordAiCall, saveKillSwitch, spendToday, topUsersByCost } from "./ai-cost";

const TASK_ID = "b2-part2-advice-from-someone";
const STUDENT = "11111111-1111-4111-8111-111111111111";
const GUEST = "22222222-2222-4222-8222-222222222222";
const OWNER = "33333333-3333-4333-8333-333333333333";
const owner: Admin = { userId: OWNER, email: "owner@example.com", role: "owner" };

let db: Db;
let storageDir: string;
let transcription: TranscriptionProvider & { transcribe: ReturnType<typeof vi.fn> };
let evaluation: EvaluationModel & { evaluate: ReturnType<typeof vi.fn> };

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  setAccessLimitsForTesting(true);
  // The 8 Dec amounts (0 free mocks, 1 free practice answer a day) these tests were written for.
  await saveAccessSettings("test", { ...DEFAULT_ACCESS_SETTINGS, freeMocks: 0, freePracticeByPart: perPart(() => 1) });
  await db.insert(users).values([
    { id: STUDENT, kind: "registered", email: "aziza@example.com" },
    { id: OWNER, kind: "registered", email: "owner@example.com" },
    { id: GUEST },
  ]).run();
  storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "cefro-cost-"));
  setAudioStorageForTesting(new LocalAudioStorage(storageDir));
  transcription = {
    name: "openai",
    model: "gpt-4o-transcribe",
    transcribe: vi.fn(async () => ({ text: FIXTURE_TRANSCRIPT, language: "en", usage: { input_tokens: 1500, output_tokens: 300 } })),
  };
  evaluation = {
    provider: "anthropic",
    model: "claude-opus-5-5",
    isDevelopmentProvider: false,
    config: {},
    evaluate: vi.fn(async () => ({ output: makeModelOutput(), provider: "anthropic", model: "claude-opus-5-5", inputTokens: 1000, outputTokens: 500 })),
  };
  setTranscriptionProviderForTesting(transcription);
  setEvaluationModelForTesting(evaluation);
});

afterEach(() => {
  setDbForTesting(undefined);
  setAccessLimitsForTesting(undefined);
  setAudioStorageForTesting(undefined);
  setTranscriptionProviderForTesting(undefined);
  setEvaluationModelForTesting(undefined);
  fs.rmSync(storageDir, { recursive: true, force: true });
});

function submit(input: { userId?: string; previousAttemptId?: string | null; sessionId?: string | null; lesson?: number | null } = {}) {
  return createAttempt({
    userId: input.userId ?? STUDENT,
    taskId: TASK_ID,
    audio: fakeWebm(),
    mimeType: "audio/webm",
    durationMs: 95_000,
    previousAttemptId: input.previousAttemptId ?? null,
    sessionId: input.sessionId ?? null,
    lesson: input.lesson ?? null,
  });
}

/** A retry that finished (so the limit on answers still being scored does not get in the way). */
async function retry(previousAttemptId: string) {
  const a = await submit({ previousAttemptId });
  await db.update(speakingAttempts).set({ status: "completed" }).where(eq(speakingAttempts.id, a.id)).run();
  return a;
}

/** Nothing was stored: no attempt row, no recording, no audio file. */
async function nothingStored() {
  expect(await db.select().from(speakingAttempts).all()).toHaveLength(0);
  expect(await db.select().from(recordings).all()).toHaveLength(0);
  expect(fs.readdirSync(storageDir)).toHaveLength(0);
}

describe("cost control", () => {
  it("stores the USD cost of every AI call (transcription and evaluation, each at its own model's price)", async () => {
    const attempt = await submit();
    await processAttempt(attempt.id);
    const calls = await db.select().from(aiCalls).all();
    expect(calls.map((c) => c.kind).sort()).toEqual(["evaluation", "transcription"]);
    const evalCall = calls.find((c) => c.kind === "evaluation")!;
    // claude-opus-5-5: 1,000 in × $4/M + 500 out × $20/M = $0.014
    expect(evalCall.costUsd).toBeCloseTo(0.014, 10);
    const sttCall = calls.find((c) => c.kind === "transcription")!;
    // gpt-4o-transcribe: 1,500 × $6/M + 300 × $10/M = $0.012
    expect(sttCall.costUsd).toBeCloseTo(0.012, 10);
    expect(sttCall.userId).toBe(STUDENT);
    expect(await spendToday()).toBeCloseTo(0.026, 10);
  });

  it("prices the development mock at 0 and an unknown model at the dearest listed price (never undercounts)", () => {
    expect(aiCallCost({ provider: "mock", model: "mock", inputTokens: 1e6, outputTokens: 1e6 })).toBe(0);
    expect(aiCallCost({ provider: "x", model: "unknown-model", inputTokens: 1_000_000, outputTokens: 0 })).toBe(6);
  });

  it("refuses scoring when today's budget is reached, before any audio is stored", async () => {
    await recordAiCall({ userId: STUDENT, attemptId: null, kind: "evaluation", provider: "anthropic", model: "claude-opus-5-5", inputTokens: 10_000, outputTokens: 1_000 }); // $0.06
    await expect(submit()).rejects.toMatchObject({ status: 503, code: "daily_budget_reached" });
    await nothingStored();
    expect(transcription.transcribe).not.toHaveBeenCalled();
  });

  it("counts yesterday's spend (Tashkent day) for the month, not for today's budget", async () => {
    await recordAiCall(
      { userId: STUDENT, attemptId: null, kind: "evaluation", provider: "anthropic", model: "claude-opus-5-5", inputTokens: 10_000, outputTokens: 1_000 },
      new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    );
    await expect(submit()).resolves.toMatchObject({ status: "uploaded" });
  });

  it("refuses scoring while the kill switch is on (and again once it is off, scoring works), before any audio is stored", async () => {
    await saveKillSwitch(OWNER, true);
    await expect(submit()).rejects.toMatchObject({ status: 503, code: "ai_paused" });
    await nothingStored();
    await expect(assertCanStartMock(STUDENT)).rejects.toMatchObject({ code: "ai_paused" });
    await saveKillSwitch(OWNER, false);
    await expect(submit()).resolves.toMatchObject({ status: "uploaded" });
  });

  it("refuses anonymous scoring: an answer and a mock need a signed-in account", async () => {
    await expect(submit({ userId: GUEST })).rejects.toMatchObject({ status: 401, code: "account_required" });
    await expect(assertCanStartMock(GUEST)).rejects.toMatchObject({ status: 401, code: "account_required" });
    await nothingStored();
  });

  it("lists the dearest users first", async () => {
    await recordAiCall({ userId: STUDENT, attemptId: null, kind: "evaluation", provider: "anthropic", model: "claude-opus-5-5", inputTokens: 1000, outputTokens: 0 });
    await recordAiCall({ userId: OWNER, attemptId: null, kind: "evaluation", provider: "anthropic", model: "claude-opus-5-5", inputTokens: 5000, outputTokens: 0 });
    const top = await topUsersByCost(new Date(0));
    expect(top.map((t) => t.userId)).toEqual([OWNER, STUDENT]);
    expect(top[0]).toMatchObject({ email: "owner@example.com", calls: 1 });
  });
});

describe("credits", () => {
  it("refuses a new mock with 0 mock credits, before anything is stored", async () => {
    await expect(assertCanStartMock(STUDENT)).rejects.toMatchObject({ status: 403, code: "mock_access_needed" });
    expect(await db.select().from(practiceSessions).all()).toHaveLength(0);
  });

  it("a class mock needs no credit of the student's (it spends the daily budget only)", async () => {
    await expect(assertCanStartMock(STUDENT, new Date(), { classMock: true })).resolves.toBeUndefined();
  });

  it("each mock gives 1 free retry; then 1 mock credit becomes 4 retries; with 0 of both the retry is refused before anything is stored", async () => {
    await changeAccess(owner, STUDENT, { addMocks: 2 });
    await db.insert(practiceSessions).values({ id: "aaaaaaaa-0000-4000-8000-000000000001", userId: STUDENT, kind: "full_mock", status: "in_progress" }).run();
    expect((await accessSummary(STUDENT)).mocksLeft).toBe(1);
    const part = await submit({ sessionId: "aaaaaaaa-0000-4000-8000-000000000001" });
    expect((await db.select().from(speakingAttempts).where(eq(speakingAttempts.id, part.id)).get())?.paidWith).toBe("mock");
    await processAttempt(part.id);

    // The free retry.
    expect(await retryNoteFor(STUDENT)).toBe("1 ta qayta urinish qoldi");
    const r1 = await retry(part.id);
    expect((await db.select().from(speakingAttempts).where(eq(speakingAttempts.id, r1.id)).get())?.paidWith).toBe("retry");
    // None left: the last mock credit will become 4 retries (one used now, three left).
    expect(await retryNoteFor(STUDENT)).toBe("1 mock → 4 ta qayta urinish");
    await retry(part.id);
    expect(await accessSummary(STUDENT)).toMatchObject({ mocksLeft: 0, retriesLeft: 3, mocksConverted: 1 });
    await retry(part.id);
    await retry(part.id);
    await retry(part.id);
    expect((await accessSummary(STUDENT)).retriesLeft).toBe(0);
    expect(await retryNoteFor(STUDENT)).toBe("Qayta urinish qolmadi");

    const before = (await db.select().from(speakingAttempts).all()).length;
    await expect(submit({ previousAttemptId: part.id })).rejects.toMatchObject({ status: 402, code: "no_retries" });
    expect(await db.select().from(speakingAttempts).all()).toHaveLength(before);
  });

  it("retries given on /admin add to the balance and are used before a mock credit is converted; unlimited wins", async () => {
    await db.insert(practiceSessions).values({ id: "aaaaaaaa-0000-4000-8000-000000000002", userId: STUDENT, kind: "full_mock", status: "in_progress" }).run();
    expect((await accessSummary(STUDENT)).retriesLeft).toBe(1);
    const row = await changeAccess(owner, STUDENT, { addRetries: 4 });
    expect(row.summary.retriesLeft).toBe(5);
    await changeAccess(owner, STUDENT, { addRetries: -10 });
    expect((await accessSummary(STUDENT)).retriesLeft).toBe(1);
    await changeAccess(owner, STUDENT, { retriesUnlimited: true });
    expect((await accessSummary(STUDENT)).retriesLeft).toBe("unlimited");
    expect((await accessSummary(STUDENT)).mocksLeft).toBe(0);
  });

  it("scores the lesson 8 Part 2 retest free once per account, then it counts as daily practice", async () => {
    const first = await submit({ lesson: 8 });
    expect((await db.select().from(speakingAttempts).where(eq(speakingAttempts.id, first.id)).get())?.paidWith).toBe("lesson8");
    expect((await accessSummary(STUDENT)).lesson8Free).toBe(false);
    expect((await accessSummary(STUDENT)).practiceToday).toBe(0);
    const second = await submit({ lesson: 8 });
    expect((await db.select().from(speakingAttempts).where(eq(speakingAttempts.id, second.id)).get())?.paidWith).toBe("practice");
  });
});

describe("admin: credits by user code, spend", () => {
  it("adds mock credits to the one account with that user code; a wrong or unknown code is refused", async () => {
    const { addMocksByUserCode } = await import("@/server/access/admin");
    const row = await addMocksByUserCode(owner, " 1111-1111 ", 5);
    expect(row).toMatchObject({ id: STUDENT, summary: { mocksLeft: 5 } });
    await expect(addMocksByUserCode(owner, "abc", 5)).rejects.toMatchObject({ status: 400, code: "invalid_user_code" });
    await expect(addMocksByUserCode(owner, "99999999", 5)).rejects.toMatchObject({ status: 404 });
    // A visitor without an account has a code too, but credits go to accounts only.
    await expect(addMocksByUserCode(owner, "22222222", 5)).rejects.toMatchObject({ status: 404 });
    await expect(addMocksByUserCode({ ...owner, role: "manager" }, "11111111", 5)).rejects.toMatchObject({ status: 403 });
  });

  it("reports today's and this month's spend, today's scorings and the top users", async () => {
    const { spendStats } = await import("@/server/access/admin");
    const attempt = await submit();
    await processAttempt(attempt.id);
    const stats = await spendStats();
    expect(stats.todayUsd).toBeCloseTo(0.026, 10);
    expect(stats.monthUsd).toBeGreaterThanOrEqual(stats.todayUsd);
    expect(stats.scoringsToday).toBe(1);
    expect(stats.limitUsd).toBe(0.05);
    expect(stats.topUsers[0]).toMatchObject({ userId: STUDENT, userCode: "11111111" });
    expect(stats.killSwitch).toEqual({ stored: false, env: false });
  });
});
