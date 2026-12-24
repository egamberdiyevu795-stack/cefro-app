import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../../../test/next-headers-mock")).nextHeadersMock);

import { answerSession } from "@/domain/voice-chat";
import { processAttempt } from "@/server/attempts/attempt-processing";
import { createAttempt } from "@/server/attempts/attempt-service";
import { aiCallCost } from "@/server/cost/ai-cost";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { setEvaluationModelForTesting } from "@/server/evaluation";
import { MockEvaluationModel } from "@/server/evaluation/mock-evaluation-model";
import { setAudioStorageForTesting } from "@/server/storage";
import { LocalAudioStorage } from "@/server/storage/local-audio-storage";
import { setTranscriptionProviderForTesting } from "@/server/transcription";
import { fakeWebm } from "../../../test/fixtures";
import { coachFor } from "./coach";
import { HANDBOOK } from "./handbook";
import { systemPrompt } from "./prompt";

const USER = "44444444-4444-4444-8444-444444444444";
const OTHER = "55555555-5555-4555-8555-555555555555";
const SAID = "I want to talk about advice from my father. When I was sixteen he told me to finish school, and I followed his advice. After that I studied every day, because I wanted to enter a good university. My father helped me a lot, and he always asked me about my lessons. In the end I passed my exams, and I felt very happy. I think young people should listen to their parents, because parents have more experience and they want the best for their children. For example, my cousin did not listen to his parents, and now he is sorry about it.";
let db: Db;
let dir: string;

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  await db.insert(users).values([{ id: USER }, { id: OTHER }]).run();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "cefro-one-"));
  setAudioStorageForTesting(new LocalAudioStorage(dir));
  setTranscriptionProviderForTesting({ name: "fake-stt", model: "fake-stt-1", transcribe: vi.fn(async () => ({ text: SAID, language: "en" })) });
  setEvaluationModelForTesting(new MockEvaluationModel({ delayMs: 0 }));
});
afterEach(() => {
  setDbForTesting(undefined);
  setAudioStorageForTesting(undefined);
  setTranscriptionProviderForTesting(undefined);
  setEvaluationModelForTesting(undefined);
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("the coach after one part on its own", () => {
  it("goes over that answer, only its owner's, and not before it is scored", async () => {
    const { id } = await createAttempt({ userId: USER, taskId: "b2-part2-advice-from-someone", audio: fakeWebm(), mimeType: "audio/webm", durationMs: 110_000, previousAttemptId: null }, { isLive: () => true });
    await expect(coachFor(USER, answerSession(id))).rejects.toMatchObject({ status: 409 });
    await processAttempt(id);
    const coach = await coachFor(USER, answerSession(id));
    expect(coach).toMatchObject({ attemptId: id, screen: { mockId: answerSession(id), partLabel: "Part 2" } });
    expect(coach.brief).toContain(SAID);
    expect(coach.brief).toContain("not a full mock");
    expect(coach.brief).not.toContain("not done");
    await expect(coachFor(OTHER, answerSession(id))).rejects.toMatchObject({ status: 404 });
    await expect(coachFor(USER, answerSession("nonsense"))).rejects.toMatchObject({ status: 404 });
  });
});

describe("the teacher's handbook", () => {
  it("holds the lessons' own words, and is the same start of every request", async () => {
    for (const words of ["If my teacher had not given me this advice", "The most striking difference is that", "those who disagree also have a point", "I have been living in Tashkent for ten years", "Ko’prik topish"]) expect(HANDBOOK).toContain(words);
    expect(HANDBOOK).not.toMatch(/undefined|\[object|\d ?(so[‘’']m|UZS)/);
    const free = systemPrompt({ question: null, turns: [] });
    expect(systemPrompt({ question: "x", turns: [], coach: { brief: "b", step: "try", left: 1 } }).startsWith(free)).toBe(true);
    expect(free.length).toBeGreaterThan(17_000); // Google keeps a start of 4 096 tokens or more
  });
  it("counts what Google had kept at a tenth of the price", () => {
    const call = { provider: "gemini", model: "gemini-3.8-flash", inputTokens: 6000, outputTokens: 0 };
    expect(aiCallCost({ ...call, cachedInputTokens: 6000 })! / aiCallCost(call)!).toBeCloseTo(0.1);
  });
});
