import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MockEvaluationModel } from "@/server/evaluation/mock-evaluation-model";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { setEvaluationModelForTesting } from "@/server/evaluation";
import { setAudioStorageForTesting } from "@/server/storage";
import { LocalAudioStorage } from "@/server/storage/local-audio-storage";
import { setTranscriptionProviderForTesting, type TranscriptionProvider } from "@/server/transcription";
import { fakeWebm } from "../../../test/fixtures";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import { processAttempt } from "./attempt-processing";
import { createAttempt, getAttemptViewForUser } from "./attempt-service";
import { examPartOf } from "@/domain/speaking/exam-part";
import { lesson7Line } from "@/features/result/lesson-cards";
import { lesson7FixLesson, lesson7Outcome, pickEarliestScored } from "@/features/result/lesson7";
import { listAttemptsForUser } from "./attempt-repository";

/*
 * (Lesson 7 comparison, below.) Part 1 through the real pipeline (docs/part1-plan.md §1, "Yozib olinmoqda"): one recording per part, the question
 * offsets sent with the upload, kept with the attempt, turned into time per question and given to the evaluator.
 * Mock providers only. Part 1 is not live (`PART_LIVE`), so these tests pass their own release rule.
 */
const USER = "11111111-1111-4111-8111-111111111111";
const live = () => true;
const ANSWER =
  "At the weekend I usually play football in the park with my friends. My favourite food is plov because it is very tasty. I spend the most time with my mother, we cook together.";

let db: Db;
let storageDir: string;
let transcription: TranscriptionProvider & { transcribe: ReturnType<typeof vi.fn> };

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  await db.insert(users).values([{ id: USER }]).run();
  storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "cefro-audio-"));
  setAudioStorageForTesting(new LocalAudioStorage(storageDir));
  transcription = { name: "fake-stt", model: "fake-stt-1", transcribe: vi.fn(async () => ({ text: ANSWER, language: "en" })) };
  setTranscriptionProviderForTesting(transcription);
  setEvaluationModelForTesting(new MockEvaluationModel({ delayMs: 0 }));
});

afterEach(() => {
  setDbForTesting(undefined);
  setAudioStorageForTesting(undefined);
  setTranscriptionProviderForTesting(undefined);
  setEvaluationModelForTesting(undefined);
  fs.rmSync(storageDir, { recursive: true, force: true });
});

const attemptInput = (taskId: string) => ({
  userId: USER,
  taskId,
  audio: fakeWebm(),
  mimeType: "audio/webm",
  durationMs: 75_000,
  previousAttemptId: null,
  questionOffsetsMs: [0, 25_000, 50_000],
});

/** Part 1.1 / 1.2 lesson 7: two real attempts through the pipeline (mock transcriber and evaluator: no Gemini call), then the comparison. */
describe("lesson 7: the comparison with the earliest scored attempt of the part", () => {
  async function scored(taskId: string, text: string) {
    transcription.transcribe.mockResolvedValueOnce({ text, language: "en" });
    const created = await createAttempt(attemptInput(taskId), { isLive: live });
    await processAttempt(created.id);
    return getAttemptViewForUser(USER, created.id);
  }
  const bandOf = (v: Awaited<ReturnType<typeof scored>>) => {
    const s = (v.evaluation!.result as MultilevelResult).scoring;
    return { band: s.band, max: s.band_max };
  };

  it("picks the first scored Part 1.1 attempt (not a Part 1.2 one), compares the bands, and offers the fix path when the score did not go up", async () => {
    const first = await scored("a2-part1-1-daily-life", "Football. Plov. Mother.");
    await scored("b1-part1-2-shopping", ANSWER);
    const second = await scored("a2-part1-1-daily-life", ANSWER);
    const rows = await listAttemptsForUser(USER);
    const entry = pickEarliestScored(rows, second.id, second.createdAt, (r) => examPartOf(r) === "1.1");
    expect(entry?.attempt.id).toBe(first.id);
    const outcome = lesson7Outcome(bandOf(first), bandOf(second), true);
    // Whatever the mock evaluator gave: "better" exactly when the band went up (the pure rule is covered in lesson7.test.ts).
    expect(outcome.kind).toBe(bandOf(second).band > bandOf(first).band ? "better" : "not_better");
    expect(lesson7Line(outcome)).toContain(`${bandOf(first).band} / ${bandOf(first).max}`);
    // The same answer again is not better: the page shows the biggest fix, never "failed".
    const same = lesson7Outcome(bandOf(second), bandOf(second), true);
    expect(same.kind).toBe("not_better");
    const result = second.evaluation!.result as MultilevelResult;
    expect(lesson7FixLesson("1.1", result.scoring.biggest_fix).step).toMatch(/^part-1-1-lesson-\d$/);
    expect(lesson7Line(same)).not.toMatch(/fail|muvaffaqiyatsiz/i);
  });

  it("the very first scored attempt of a part has nothing to compare with", async () => {
    const only = await scored("b1-part1-2-shopping", ANSWER);
    const rows = await listAttemptsForUser(USER);
    expect(pickEarliestScored(rows, only.id, only.createdAt, (r) => examPartOf(r) === "1.2")).toBeUndefined();
    expect(lesson7Outcome(null, bandOf(only), false).kind).toBe("first");
  });
});

describe("the two newest Part 1.2 tasks (browser voice) go through the real pipeline with the mock providers", () => {
  it.each(["b1-part1-2-car-or-public-transport", "b1-part1-2-free-time-different-ages"])("%s is scored on the Part 1.2 rubric", async (taskId) => {
    transcription.transcribe.mockResolvedValueOnce({
      text: "In the first picture a man is driving a car and he has a coffee. In the second picture a woman is standing in a bus. Because it is faster and I prefer my own car, but the bus is cheaper and the children and friends have fun in the park.",
      language: "en",
    });
    const created = await createAttempt({ ...attemptInput(taskId), questionOffsetsMs: [0, 40_000, 70_000] }, { isLive: live });
    await processAttempt(created.id);
    const view = await getAttemptViewForUser(USER, created.id);
    expect(view.status).toBe("completed");
    expect((view.evaluation!.result as MultilevelResult).rubric_id).toBe("multilevel-q4-6");
    expect((view.evaluation!.result as MultilevelResult).scoring.band).toBeGreaterThanOrEqual(1);
  });
});
