import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { aiCalls, quickWins, users } from "@/server/db/schema";
import { saveKillSwitch } from "@/server/cost/ai-cost";
import { setEvaluationModelForTesting } from "@/server/evaluation";
import { MockEvaluationModel } from "@/server/evaluation/mock-evaluation-model";
import { setAudioStorageForTesting } from "@/server/storage";
import { LocalAudioStorage } from "@/server/storage/local-audio-storage";
import { setTranscriptionProviderForTesting } from "@/server/transcription";
import { fakeWebm } from "../../../test/fixtures";
import { deleteAccount } from "@/server/account/delete-account";
import { processAttempt } from "@/server/attempts/attempt-processing";
import { createAttempt, getAttemptViewForUser } from "@/server/attempts/attempt-service";
import { setQuickWinModelForTesting, type QuickWinModel } from "./model";
import { parseQuickWinOutput, QUOTE_MAX } from "./parse";

const USER = "44444444-4444-4444-8444-444444444444";
const ANSWER = "I want to talk about advice from my father. When I was sixteen he told me to finish school, and I followed his advice.";
const ctx = { part: "2", transcript: ANSWER, questionCount: 3 } as const;
const raw = (quickWins: unknown[], weaknesses: unknown[] = []) => JSON.stringify({ quickWins, weaknesses });

describe("parseQuickWinOutput: closed lists, verbatim quotes", () => {
  it("keeps a known id of the part with a verbatim quote", () => {
    expect(parseQuickWinOutput(raw([{ id: "QW-2-Q3STORY", quote: "I followed his advice." }], ["fluency"]), ctx)).toEqual({ quickWins: [{ id: "QW-2-Q3STORY", quote: "I followed his advice." }], weaknesses: ["fluency"] });
  });
  it("is lenient about case, spacing and curly quotes", () => {
    expect(parseQuickWinOutput(raw([{ id: "QW-2-Q3STORY", quote: "I  FOLLOWED his advice" }]), ctx)?.quickWins).toHaveLength(1);
  });
  it("drops unknown ids, ids of another part and ids read from data", () => {
    const out = parseQuickWinOutput(raw([{ id: "QW-NOPE", quote: "I followed" }, { id: "QW-11-SHORT", quote: "I followed" }, { id: "QW-2-MISSQ", quote: "I followed", question: 1 }]), ctx);
    expect(out?.quickWins).toEqual([]);
  });
  it("drops a quote that is not in the transcript or is longer than the limit; drops unknown weaknesses", () => {
    const long = { ...ctx, transcript: "word ".repeat(60) };
    expect(parseQuickWinOutput(raw([{ id: "QW-2-Q3STORY", quote: "I never said this" }], ["magic", "vocabulary"]), ctx)).toEqual({ quickWins: [], weaknesses: ["vocabulary"] });
    expect(parseQuickWinOutput(raw([{ id: "QW-2-Q3STORY", quote: "word ".repeat(40) }]), long)?.quickWins).toEqual([]);
    expect(QUOTE_MAX).toBe(120);
  });
  it("is no result at all for anything that is not the asked-for shape", () => {
    for (const bad of ["", "nonsense", "[]", "null", JSON.stringify({ quickWins: "x", weaknesses: [] })]) expect(parseQuickWinOutput(bad, ctx)).toBeNull();
  });
});

let db: Db;
let dir: string;
const model = (detect: QuickWinModel["detect"]): QuickWinModel => ({ provider: "fake", model: "fake-qw", detect });
const ok = vi.fn(async () => ({ output: raw([{ id: "QW-2-Q3STORY", quote: "I followed his advice." }], ["fluency"]), provider: "gemini", model: "gemini-3-flash", inputTokens: 800, outputTokens: 60 }));

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  await db.insert(users).values([{ id: USER }]).run();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "cefro-qw-"));
  setAudioStorageForTesting(new LocalAudioStorage(dir));
  setTranscriptionProviderForTesting({ name: "fake-stt", model: "fake-stt-1", transcribe: vi.fn(async () => ({ text: ANSWER, language: "en" })) });
  setEvaluationModelForTesting(new MockEvaluationModel({ delayMs: 0 }));
  ok.mockClear();
});
afterEach(() => {
  setDbForTesting(undefined);
  setAudioStorageForTesting(undefined);
  setTranscriptionProviderForTesting(undefined);
  setEvaluationModelForTesting(undefined);
  setQuickWinModelForTesting(undefined);
  fs.rmSync(dir, { recursive: true, force: true });
});

const run = async () => {
  const created = await createAttempt({ userId: USER, taskId: "b2-part2-advice-from-someone", audio: fakeWebm(), mimeType: "audio/webm", durationMs: 110_000, previousAttemptId: null }, { isLive: () => true });
  await processAttempt(created.id);
  return created.id;
};

describe("the extra call in the scoring pipeline", () => {
  it("stores the validated quick wins, records the call's cost, and the view carries them", async () => {
    setQuickWinModelForTesting(model(ok));
    const id = await run();
    expect(ok).toHaveBeenCalledTimes(1);
    const stored = await db.select().from(quickWins).where(eq(quickWins.attemptId, id)).get();
    expect(stored?.result).toEqual({ quickWins: [{ id: "QW-2-Q3STORY", quote: "I followed his advice." }], weaknesses: ["fluency"] });
    const call = (await db.select().from(aiCalls).all()).find((c) => c.kind === "quick_wins");
    expect(call).toMatchObject({ attemptId: id, userId: USER, provider: "gemini", inputTokens: 800, outputTokens: 60 });
    const view = await getAttemptViewForUser(USER, id);
    expect(view.status).toBe("completed");
    expect(view.quickWins?.quickWins.map((q) => q.id)).toEqual(["QW-2-Q3STORY"]);
  });

  it("deleting the account deletes the stored quotes too", async () => {
    setQuickWinModelForTesting(model(ok));
    await run();
    expect(await db.select().from(quickWins).all()).toHaveLength(1);
    await deleteAccount(USER);
    expect(await db.select().from(quickWins).all()).toHaveLength(0);
  });

  it("a failed call means no quick wins and an unbroken result", async () => {
    setQuickWinModelForTesting(model(async () => { throw new Error("provider down"); }));
    const id = await run();
    const view = await getAttemptViewForUser(USER, id);
    expect(view.status).toBe("completed");
    expect(view.evaluation).not.toBeNull();
    expect(view.quickWins ?? null).toBeNull();
    expect(await db.select().from(quickWins).all()).toHaveLength(0);
  });

  it("unusable output is still paid for (cost recorded) and stores nothing", async () => {
    setQuickWinModelForTesting(model(async () => ({ output: "not json", provider: "gemini", model: "gemini-3-flash", inputTokens: 500, outputTokens: 5 })));
    await run();
    expect((await db.select().from(aiCalls).all()).filter((c) => c.kind === "quick_wins")).toHaveLength(1);
    expect(await db.select().from(quickWins).all()).toHaveLength(0);
  });

  it("is skipped while AI is paused: no call, no cost row; and when no model is configured", async () => {
    await db.insert(users).values([{ id: "owner-1" }]).run();
    await saveKillSwitch("owner-1", true);
    setQuickWinModelForTesting(model(ok));
    // Scoring itself refuses while paused; the detector on its own must also stay quiet.
    const { detectQuickWins } = await import("./detect");
    const out = await detectQuickWins({ userId: USER, attemptId: "x", task: (await import("@/content/speaking")).getAnySpeakingTask("b2-part2-advice-from-someone")!, result: {} as never, transcript: ANSWER, durationMs: 1000, questionSeconds: null });
    expect(out).toBeNull();
    expect(ok).not.toHaveBeenCalled();
    setQuickWinModelForTesting(null);
    expect(await detectQuickWins({ userId: USER, attemptId: "x", task: (await import("@/content/speaking")).getAnySpeakingTask("b2-part2-advice-from-someone")!, result: {} as never, transcript: ANSWER, durationMs: 1000, questionSeconds: null })).toBeNull();
  });
});

describe("teacher report fields (21 Dec)", () => {
  const ctx = { part: "2" as const, transcript: "I like football a lot", questionCount: 3 };
  it("keeps the better answer and the Uzbek advice when within limits", () => {
    const out = parseQuickWinOutput(JSON.stringify({ quickWins: [], weaknesses: [], better: " I think money helps. ", advice: { blocker: "3-savolga javob yo‘q.", action: "“I think people…” bilan boshlang." } }), ctx);
    expect(out).toEqual({ quickWins: [], weaknesses: [], better: "I think money helps.", advice: { blocker: "3-savolga javob yo‘q.", action: "“I think people…” bilan boshlang." } });
  });
  it("drops a better answer whose bold marks do not pair up", () => {
    expect(parseQuickWinOutput(JSON.stringify({ quickWins: [], weaknesses: [], better: "I **think people" }), ctx)).toEqual({ quickWins: [], weaknesses: [] });
  });
  it("drops a too long or half advice, and still keeps the rest", () => {
    const out = parseQuickWinOutput(JSON.stringify({ quickWins: [], weaknesses: ["fluency"], better: "x".repeat(651), advice: { blocker: "A" } }), ctx);
    expect(out).toEqual({ quickWins: [], weaknesses: ["fluency"] });
  });
});
