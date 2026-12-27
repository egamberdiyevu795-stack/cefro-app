import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getSpeakingTask } from "@/content/speaking";
import { toPublicTask } from "@/domain/speaking/task";
import { mockRetryAttempt, mockResultHref, mockResultSource, selectMock } from "@/features/result/mock-data";
import { ScoringResult } from "@/features/result/sections";
import { GOAL_LABEL, resultPageState } from "@/features/result/view-model";
import { getSpeakingRubric } from "@/server/evaluation/rubrics";
import { isEarlyFinish, mockScoringHref, practiceHref, retryGoalOf } from "../lib/practice-flow";
import { GoalCard, BriefCard, MicrophoneState, PracticeLayout, PreparationCard, RecordingCard, TaskCard, type MicrophoneStateKind } from "./screens";

const speakingTask = getSpeakingTask("b2-part2-advice-from-someone")!;
const task = toPublicTask(speakingTask);
const config = getSpeakingRubric(speakingTask).config;
const noop = () => undefined;
const goal = retryGoalOf(mockRetryAttempt({ anchor: "A2-b1-all-three", run: 1 }, task));

const BLACK = /class="[^"]*\bbg-primary text-on-primary\b/g;
const html = (el: React.ReactElement) => renderToStaticMarkup(el);
const blacks = (markup: string) => (markup.match(BLACK) ?? []).length;
const screen = (step: React.ReactElement) => html(createElement(PracticeLayout, { task: createElement(TaskCard, { task }), step }));

const SCREENS: Array<[string, React.ReactElement, number]> = [
  ["brief", createElement(BriefCard, { task, goal: null, onStart: noop }), 1],
  ["brief (retry)", createElement(BriefCard, { task, goal, onStart: noop, onDropGoal: noop }), 1],
  ["preparation", createElement(PreparationCard, { task, remainingMs: 42_000, goal, onSkip: noop }), 0],
  ["recording", createElement(RecordingCard, { task, remainingMs: 90_000, level: 0.5, goal, earlyWarning: false, onFinish: noop, onKeepSpeaking: noop, onFinishAnyway: noop }), 1],
  ["recording, early warning", createElement(RecordingCard, { task, remainingMs: 100_000, level: 0.5, goal, earlyWarning: true, onFinish: noop, onKeepSpeaking: noop, onFinishAnyway: noop }), 1],
  ...(["asking", "permission_denied", "no_microphone", "recorder_failed", "unsupported"] as MicrophoneStateKind[]).map(
    (kind) =>
      [`microphone ${kind}`, createElement(BriefCard, { task, goal: null, onStart: noop, microphone: createElement(MicrophoneState, { kind, onRetry: noop }) }), kind === "asking" || kind === "unsupported" ? 0 : 1] as [string, React.ReactElement, number],
  ),
];

describe("practice screens", () => {
  it.each(SCREENS)("%s: the right number of black buttons, no text under 11 px, questions and picture shown", (_name, step, expected) => {
    const markup = screen(step);
    expect(blacks(markup)).toBe(expected);
    expect(markup).not.toMatch(/text-\[(\d|10)(\.\d+)?px\]|text-xs\b/);
    for (const prompt of task.prompts) expect(markup).toContain(prompt.replace(/'/g, "&#x27;"));
    expect(markup).toContain("Rasmni tasvirlashingiz shart emas");
  });

  it("brief shows the title, timings and one 'Tayyorlanishni boshlash'", () => {
    const markup = screen(createElement(BriefCard, { task, goal: null, onStart: noop }));
    expect(markup).toContain(task.title);
    expect(markup).toContain("1 daqiqa");
    expect(markup).toContain("2 daqiqa");
    expect(markup).toContain("Tayyorlanishni boshlash");
    expect(markup).not.toContain("Maqsadingiz:");
  });

  it("a retry held only by the language level: its sentences on the brief and the preparation, gone while recording (27 Dec)", () => {
    expect(goal?.sayIsGoal).toBe(true);
    const first = goal!.say![0].gaps![0];
    const shown = SCREENS.slice(1, 5).map(([name, step]) => [name, html(step).includes(`>${first}<`)] as const);
    for (const [name, has] of shown) expect([name, has]).toEqual([name, !/record|early/i.test(name)]);
  });

  it("a retry with a task to do shows 'Maqsadingiz: …' on every screen, the sentences only before speaking", () => {
    const task2 = { objective: "3-savolga javob bering", check: null, say: goal!.say, sayIsGoal: false };
    const first = goal!.say![0].gaps![0];
    const before = html(createElement(GoalCard, { goal: task2 }));
    const speaking = html(createElement(GoalCard, { goal: task2, speaking: true }));
    for (const m of [before, speaking]) expect(m).toContain("Maqsadingiz:</span> 3-savolga javob bering");
    expect(before).toContain(`>${first}<`);
    expect(speaking).not.toContain(`>${first}<`);
  });

  it("the microphone states: asking has no button; denied says how to fix it on each device", () => {
    expect(html(createElement(MicrophoneState, { kind: "asking", onRetry: noop }))).not.toContain("<button");
    const denied = html(createElement(MicrophoneState, { kind: "permission_denied", onRetry: noop }));
    for (const device of ["Kompyuterda", "iPhone yoki iPad (Safari)", "Android (Chrome)"]) expect(denied).toContain(device);
    expect(html(createElement(MicrophoneState, { kind: "no_microphone", onRetry: noop }))).toContain("Mikrofon topilmadi");
  });

  it("finishing under a minute is 'very early'", () => {
    expect(isEarlyFinish(59_000, 120)).toBe(true);
    expect(isEarlyFinish(60_000, 120)).toBe(false);
  });
});

describe("retry goal hand-off (mock mode)", () => {
  it("links: the practice page carries the retried attempt; Finish goes to Scoring… with it", () => {
    expect(practiceHref(task.id, { mock: true, retry: "A2-b1-all-three", run: 1 })).toBe(
      "/practice/speaking/b2-part2-advice-from-someone?mock=1&retry=A2-b1-all-three&run=1",
    );
    expect(practiceHref(task.id, { retry: "abc" })).toBe("/practice/speaking/b2-part2-advice-from-someone?retry=abc");
    expect(mockScoringHref({ anchor: "A2-b1-all-three", run: 1 })).toBe("/result?state=scoring&next=1&from=A2-b1-all-three&fromRun=1&mock=1");
    expect(mockScoringHref(null)).toBe("/result?state=scoring&next=1&mock=1");
  });

  it("Scoring… shows the same goal, then opens the retry result, which says 'Maqsadga erishildi' or 'Hali yo’q'", () => {
    const query = { state: "scoring", next: "1", from: "A2-b1-all-three", fromRun: "1" };
    const selection = selectMock(query);
    const state = resultPageState(mockResultSource(selection, task, config));
    if (state.kind !== "scoring") throw new Error(state.kind);
    expect(state.goal).toBe(goal!.objective);
    expect(html(createElement(ScoringResult, { state }))).toContain("Maqsadingiz:");
    expect(mockResultHref(selection)).toBe("/result?state=retry&from=A2-b1-all-three&fromRun=1&mock=1");
    expect(mockResultHref(selectMock({ state: "scoring", next: "1" }))).toBe("/result?anchor=A2-b1-all-three&mock=1");

    const met = resultPageState(mockResultSource(selectMock({ state: "retry", from: "A2-b1-all-three", fromRun: "1" }), task, config));
    const notYet = resultPageState(mockResultSource(selectMock({ state: "retry", from: "A3-b2-q3-missing", fromRun: "1" }), task, config));
    if (met.kind !== "scored" || notYet.kind !== "scored") throw new Error("expected scored");
    expect(GOAL_LABEL[met.view.retry!.goal!]).toBe("Maqsadga erishildi");
    expect(GOAL_LABEL[notYet.view.retry!.goal!]).toBe("Hali yo’q");
    expect(notYet.view.retry!.goalText).toBe(mockRetryAttempt({ anchor: "A3-b2-q3-missing", run: 1 }, task).evaluation!.result.retry_focus[0].objective);
  });

  it("a first attempt's Scoring… has no goal", () => {
    const state = resultPageState(mockResultSource(selectMock({ state: "scoring" }), task, config));
    expect(state).toMatchObject({ kind: "scoring", goal: null });
  });
});

describe("retry goal loading", () => {
  it("the brief offers no Tayyorlanishni boshlash (no black button) while a retry loads its goal", async () => {
    const { BriefCard, RetryGoalLoading } = await import("./screens");
    const task = toPublicTask(getSpeakingTask("b2-part2-advice-from-someone")!);
    const html = renderToStaticMarkup(createElement(BriefCard, { task, goal: null, onStart: () => {}, microphone: createElement(RetryGoalLoading) }));
    expect(html).toContain("Maqsadingiz yuklanmoqda");
    expect(html).toContain('role="status"');
    expect(html).not.toContain("Tayyorlanishni boshlash");
    expect(html.match(/class="[^"]*\bbg-primary text-on-primary\b/g) ?? []).toHaveLength(0);
    expect(html).not.toMatch(/text-\[(\d|10)(\.\d+)?px\]|text-xs\b/);
  });
});

describe("retry goal unavailable (failed or slow load)", () => {
  it.each(["failed", "slow"] as const)("%s: a short message, black Qayta urinish, quiet Maqsadsiz boshlash, no text under 11 px", async (reason) => {
    const { BriefCard, RetryGoalUnavailable } = await import("./screens");
    const task = toPublicTask(getSpeakingTask("b2-part2-advice-from-someone")!);
    const action = createElement(RetryGoalUnavailable, { reason, onTryAgain: () => {}, onStartWithoutGoal: () => {} });
    const html = renderToStaticMarkup(createElement(BriefCard, { task, goal: null, onStart: () => {}, microphone: action }));
    expect(html).toContain(reason === "failed" ? "Maqsadingizni yuklab bo’lmadi." : "Maqsadingiz yuklanishi juda uzoq davom etyapti.");
    expect(html).toContain("Qayta urinib ko’ring yoki bu topshiriqni maqsadsiz mashq qiling.");
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("Tayyorlanishni boshlash"); // the message replaces it
    const blacks = html.match(/<button[^>]*class="[^"]*\bbg-primary text-on-primary\b[^"]*"[^>]*>(.*?)<\/button>/g) ?? [];
    expect(blacks).toHaveLength(1);
    expect(blacks[0]).toContain("Qayta urinish");
    expect(html).toMatch(/<button[^>]*class="[^"]*\bbg-well\b[^"]*"[^>]*>.*?Maqsadsiz boshlash<\/button>/);
    expect(html).not.toMatch(/text-\[(\d|10)(\.\d+)?px\]|text-xs\b/);
  });
});
