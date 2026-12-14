import { describe, expect, it } from "vitest";
import { getLessonFlow, type LessonContext } from "@/content/lesson-flow";
import { EXAM_CHOICE_ID, EXAM_FAR_NOTE, FREE_CHECK_LINE, START_CHOICE_ID, START_HREF, START_RECOMMENDED_TAG, SPEAKING_INTRO } from "@/content/lesson-flow/speaking-intro";
import { mergeProgress, parseProgress } from "@/domain/lessons/progress";
import { homeLesson, lessonName } from "./home-lesson";

const ctx = (answers: Record<string, string> = {}, extra: Partial<LessonContext> = {}): LessonContext => ({
  intro: { exam: { kind: "none" } },
  details: {},
  extras: {},
  roundPeeks: {},
  answers,
  mistakes: {},
  ...extra,
});

describe("Home's lesson", () => {
  it("a new student: Speakingga tanishtiruv (the CEFRO intro does not count as started)", () => {
    expect(homeLesson({ done: {}, resumeAt: {} })).toMatchObject({ kind: "intro", href: "/learn/speaking-intro" });
    expect(homeLesson({ done: { intro: 5 }, resumeAt: {} }).kind).toBe("intro");
  });

  it("a lesson left halfway wins: Davom etish opens it (the lesson reopens on the screen it was left)", () => {
    const h = homeLesson({ done: { "speaking-intro": 1 }, resumeAt: { "part-2-lesson-3a": 9 }, start: "2" });
    expect(h).toMatchObject({ kind: "continue", step: "part-2-lesson-3a", href: "/learn/part-2-lesson-3a" });
    expect(h.kind === "continue" && h.name).toBe("Part 2 · 3-dars (1-qism): Javob o’rtasi");
    // Even before the intro is finished: started is started.
    expect(homeLesson({ done: {}, resumeAt: { "part-1-2-lesson-1": 3 } }).kind).toBe("continue");
    // An old place left before newer finished lessons is not "continue".
    expect(homeLesson({ done: { "part-1-2-lesson-1": 10 }, resumeAt: { "part-2-lesson-1": 5 } })).toMatchObject({ kind: "next", step: "part-1-2-lesson-2" });
  });

  it("after the intro: the next unfinished lesson of the chosen part; Bilmayman and no choice = Part 1.2", () => {
    expect(homeLesson({ done: { "speaking-intro": 1 }, resumeAt: {}, start: "2" })).toMatchObject({ kind: "next", step: "part-2-lesson-0", part: "2", doneInPart: 0 });
    expect(homeLesson({ done: { "speaking-intro": 1, "part-2-lesson-0": 2, "part-2-lesson-1": 3 }, resumeAt: {}, start: "2" })).toMatchObject({ step: "part-2-lesson-2", doneInPart: 2 });
    expect(homeLesson({ done: { "speaking-intro": 1 }, resumeAt: {}, start: "unknown" })).toMatchObject({ step: "part-1-2-lesson-0" });
    expect(homeLesson({ done: { "speaking-intro": 1 }, resumeAt: {} })).toMatchObject({ step: "part-1-2-lesson-0" });
    // No choice yet, lessons done: the part last worked on.
    expect(homeLesson({ done: { "part-3-lesson-0": 1, "part-3-lesson-1": 2 }, resumeAt: {} })).toMatchObject({ part: "3", step: "part-3-lesson-2a" });
  });

  it("a part's skipped lesson 0 is never 'next'; a finished part says so", () => {
    expect(homeLesson({ done: { "part-1-2-lesson-1": 1 }, resumeAt: {}, start: "1.2" })).toMatchObject({ step: "part-1-2-lesson-2" });
    const all = Object.fromEntries(["0", "1", "2", "3", "4", "5", "6", "7"].map((n, i) => [`part-1-1-lesson-${n}`, i + 1]));
    expect(homeLesson({ done: all, resumeAt: {}, start: "1.1" })).toMatchObject({ kind: "all-done", part: "1.1" });
  });

  it("names lessons for the card", () => {
    expect(lessonName("speaking-intro")).toBe("Speakingga tanishtiruv");
    expect(lessonName("part-1-2-lesson-2")).toBe("Part 1.2 · 2-dars: Rasm skeleti");
  });
});

describe("Speakingga tanishtiruv", () => {
  const screen = (id: string) => SPEAKING_INTRO.screens.find((s) => s.id === id)!;

  it("is a registered lesson of 8 screens (part screens two by two, 14 Dec), with no AI and no recording", () => {
    expect(getLessonFlow("speaking-intro")).toBe(SPEAKING_INTRO);
    expect(SPEAKING_INTRO.screens).toHaveLength(8);
    const kinds = new Set(SPEAKING_INTRO.screens.flatMap((s) => s.items(ctx())).map((i) => i.kind));
    // "exam-date": the speaking date on the last screen (a native date picker, no AI, no recording).
    expect([...kinds].sort()).toEqual(["card", "choice", "exam-date", "msg"]);
  });

  it("screen 6: three options in the spec's order, Part 1.1 is right", () => {
    const choice = screen("si-6").items(ctx()).find((i) => i.kind === "choice");
    expect(choice && choice.kind === "choice" && choice.ordered && choice.reveal).toBe(true);
    if (choice?.kind !== "choice") throw new Error("no choice");
    expect(choice.options.map((o) => o.label)).toEqual([
      "Part 1.1: 3 ta savolga 30 soniyadan, A2 darajada gapirib",
      "Part 2: 2 daqiqa, B2 darajada gapirib",
      "Part 3: 2 daqiqa, C1 darajada, bog‘lovchilar bilan",
    ]);
    expect(choice.options.map((o) => !!o.correct)).toEqual([true, false, false]);
  });

  it("screen 8: the free check line names only parts with a free AI-scored last lesson", () => {
    expect(JSON.stringify(screen("si-8").items(ctx()))).toContain(FREE_CHECK_LINE);
    expect(FREE_CHECK_LINE).toContain("Part 1.1 va 1.2");
    expect(FREE_CHECK_LINE).not.toContain("Part 3");
  });

  it("screen 9: five options, the button waits for a pick, each opens its part's lesson 0 (Bilmayman: Part 1.2)", () => {
    const s = screen("si-9");
    expect(s.startChoice).toBe(START_CHOICE_ID);
    expect(s.button?.(ctx())).toBe("Birinchi darsni boshlash");
    expect(s.ready?.(ctx())).toBe(false);
    // Both questions must be answered: how long until the exam (13 Dec) and the part.
    expect(s.ready?.(ctx({ [START_CHOICE_ID]: "2" }))).toBe(false);
    expect(s.ready?.(ctx({ [EXAM_CHOICE_ID]: "1to3m", [START_CHOICE_ID]: "2" }))).toBe(true);
    expect(START_HREF).toEqual({
      "1.1": "/learn/part-1-1-lesson-0",
      "1.2": "/learn/part-1-2-lesson-0",
      "2": "/learn/part-2-lesson-0",
      "3": "/learn/part-3-lesson-0",
      unknown: "/learn/part-1-2-lesson-0",
    });
    const tagged = (c: LessonContext) => s.items(c).flatMap((i) => (i.kind === "choice" ? i.options.filter((o) => o.tag) : []));
    expect(tagged(ctx())).toEqual([]);
    expect(tagged(ctx({}, { startRecommended: "2" }))).toEqual([expect.objectContaining({ id: "2", tag: START_RECOMMENDED_TAG })]);
  });

  it("screen 9: the note for an exam more than 3 months away shows only for that pick", () => {
    const s = screen("si-9");
    const texts = (c: LessonContext) => s.items(c).flatMap((i) => (i.kind === "msg" ? [i.text] : []));
    expect(texts(ctx({ [EXAM_CHOICE_ID]: "gt3m" }))).toContain(EXAM_FAR_NOTE);
    for (const exam of ["lt2w", "lt1m", "1to3m", "unknown"]) expect(texts(ctx({ [EXAM_CHOICE_ID]: exam }))).not.toContain(EXAM_FAR_NOTE);
    expect(texts(ctx())).not.toContain(EXAM_FAR_NOTE);
  });

  it("uses ‘ and ’ only, never a plain apostrophe", () => {
    const text = JSON.stringify(SPEAKING_INTRO.screens.flatMap((s) => [s.title, s.button?.(ctx()), ...s.items(ctx({}, { startRecommended: "1.1" }))]));
    expect(text).not.toContain("'");
  });
});

describe("the start choice in lesson progress", () => {
  it("is parsed, checked and the newer pick wins", () => {
    expect(parseProgress({ done: {}, resume: {}, start: { part: "2", at: 5 } }).start).toEqual({ part: "2", at: 5 });
    expect(parseProgress({ done: {}, resume: {}, start: { part: "9", at: 5 } }).start).toBeUndefined();
    expect(parseProgress({ done: {}, resume: {} })).toEqual({ done: {}, resume: {} });
    const a = { done: {}, resume: {}, start: { part: "2" as const, at: 5 } };
    const b = { done: {}, resume: {}, start: { part: "3" as const, at: 9 } };
    expect(mergeProgress(a, b).start?.part).toBe("3");
    expect(mergeProgress(b, a).start?.part).toBe("3");
    expect(mergeProgress(a, { done: {}, resume: {} }).start?.part).toBe("2");
  });
});
