import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VOICE_LIMITS } from "@/config/voice";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { aiCalls } from "@/server/db/schema";
import { hedged } from "./hedge";
import { assertMayTalk } from "./limits";

const NOW = new Date("2026-12-24T10:00:00.000Z");
const ago = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString();
let db: Db;
let id = 0;

/** `n` answers: each is one call that hears and one that speaks. */
async function answered(n: number, { user = "a", attemptId = null as string | null, at = ago(1), usd = 0.0067 } = {}) {
  for (let i = 0; i < n; i++) {
    const row = { userId: user, attemptId, kind: "voice" as const, provider: "gemini", createdAt: at };
    await db.insert(aiCalls).values([
      { ...row, id: `c${id++}`, model: "gemini-3.8-flash", costUsd: usd / 3 },
      { ...row, id: `c${id++}`, model: "gemini-3.8-flash-tts", costUsd: (usd * 2) / 3 },
    ]);
  }
}
const may = (over: Partial<Parameters<typeof assertMayTalk>[0]> = {}) =>
  assertMayTalk({ userId: "a", attemptId: null, exempt: false, ...over }, NOW).then(() => "yes", (e: { code: string }) => e.code);

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
});
afterEach(() => setDbForTesting(undefined));

describe("what a student may spend on Cefro's voice", () => {
  it("free talk: a number a day, counted once per answer, new again the next Tashkent day", async () => {
    await answered(VOICE_LIMITS.talkAnswersPerDay - 1);
    expect(await may()).toBe("yes");
    await answered(1);
    expect(await may()).toBe("voice_day_limit");
    expect(await may({ userId: "b" })).toBe("yes"); // nobody else's
    expect(await assertMayTalk({ userId: "a", attemptId: null, exempt: false }, new Date("2026-12-24T19:00:00.000Z"))).toBeUndefined(); // 00:00 in Tashkent
  });

  it("free talk: a number in 30 days", async () => {
    await answered(VOICE_LIMITS.talkAnswersPer30Days, { at: ago(72) });
    expect(await may()).toBe("voice_month_limit");
    await db.delete(aiCalls);
    await answered(VOICE_LIMITS.talkAnswersPer30Days, { at: ago(31 * 24) });
    expect(await may()).toBe("yes");
  });

  it("a mock has its own number, apart from free talk and from other mocks", async () => {
    await answered(VOICE_LIMITS.answersPerMock, { attemptId: "m1", at: ago(200) });
    expect(await may({ attemptId: "m1" })).toBe("voice_mock_limit");
    expect(await may({ attemptId: "m2" })).toBe("yes");
    expect(await may()).toBe("yes");
  });

  it("the owner has no personal number, but the day's money holds for everybody", async () => {
    await answered(40);
    expect(await may({ exempt: true })).toBe("yes");
    await answered(1, { user: "b", usd: VOICE_LIMITS.dailyUsd });
    for (const who of [{ exempt: true }, { userId: "c" }, { userId: "c", attemptId: "m9" }]) expect(await may(who)).toBe("voice_budget_reached");
  });
});

describe("hedged: a stuck request is asked once more", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const after = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(resolve, ms, value));

  it("asks once when the answer comes in time", async () => {
    const start = vi.fn(() => after(100, "first"));
    const result = hedged(start, 1000);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await result).toBe("first");
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("uses whichever answers first and cancels the other", async () => {
    const signals: AbortSignal[] = [];
    const result = hedged((signal) => (signals.push(signal), after(signals.length === 1 ? 20_000 : 200, signals.length)), 1000);
    await vi.advanceTimersByTimeAsync(1300);
    expect(await result).toBe(2);
    expect(signals.map((s) => s.aborted)).toEqual([true, false]);
  });

  it("passes on an error at once, and stops when the student leaves", async () => {
    await expect(hedged(() => Promise.reject(new Error("no")), 1000)).rejects.toThrow("no");
    const leave = new AbortController();
    const seen: AbortSignal[] = [];
    const result = hedged((signal) => (seen.push(signal), after(9000, 1)), 1000, leave.signal);
    leave.abort();
    await expect(result).rejects.toBeDefined();
    expect(seen[0].aborted).toBe(true);
  });
});
