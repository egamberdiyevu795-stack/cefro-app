import { describe, expect, it } from "vitest";
import { getSpeakingTask } from "@/content/speaking";
import { SOUND_FILES } from "@/features/lesson-flow/sounds";
import { LESSON_FLOWS, getLessonFlow, type IntroContext, type IntroTest, type LessonContext } from "./index";
import { strongPartsText } from "./intro";

const FULL: IntroTest = { kind: "full", weakest: "2", results: [{ part: "1.1", level: "A2" }, { part: "2", level: "B1" }] };
const intro: IntroContext = { test: FULL, daysToExam: 7, minutesPerDay: 25 };
const ctx = (answers: Record<string, string> = {}, mistakes: Record<string, number> = {}, i: Partial<IntroContext> = {}): LessonContext => ({
  intro: { ...intro, ...i },
  answers,
  mistakes,
});

describe("lesson flows", () => {
  it("has the intro, lesson 0 and lesson 1 and nothing else (slice 1)", () => {
    expect(LESSON_FLOWS.map((f) => f.step)).toEqual(["intro", "part-2-lesson-0", "part-2-lesson-1"]);
    expect(getLessonFlow("part-2-lesson-2")).toBeUndefined();
  });

  it("every screen has lines, and every pinned task exists", () => {
    for (const flow of LESSON_FLOWS) {
      for (const screen of flow.screens) {
        expect(screen.items(ctx()).length).toBeGreaterThan(0);
        if (screen.pinned) expect(getSpeakingTask(screen.pinned.taskId)).toBeDefined();
        const choice = screen.items(ctx()).find((i) => i.kind === "choice");
        // A screen either has a button or moves on by a pick.
        expect(Boolean(screen.button) || (choice?.kind === "choice" && choice.advance)).toBe(true);
      }
    }
  });

  it("fills the intro for the weakest part, the exam days and the no-date plan", () => {
    expect(strongPartsText("2")).toBe("Part 1.1, 1.2 va 3");
    const [s1, , , s4] = getLessonFlow("intro")!.screens;
    const text = (items: ReturnType<typeof s1.items>) => items.filter((i) => i.kind === "msg").map((i) => (i.kind === "msg" ? i.text : "")).join("\n");
    expect(text(s1.items(ctx()))).toContain("eng ko’p ballni Part 2 dan yo’qotayotgan");
    expect(text(s4.items(ctx()))).toContain("Imtihoningizga 7 kun bor ekan. Kuniga 25 daqiqa yetarli. Gazini bosing!");
    expect(text(s4.items(ctx({}, {}, { daysToExam: null })))).toContain("14 kunlik reja");
  });

  it("intro screen 1 follows the student's data: full test, only the Part 2 entry test, or skipped", () => {
    const s1 = getLessonFlow("intro")!.screens[0];
    const msgs = (c: LessonContext) => s1.items(c).flatMap((i) => (i.kind === "msg" ? [i.text] : []));
    const withTest = (test: IntroTest) => ctx({}, {}, { test });
    // Full test: the real weakest part named, the other parts called fine, all tiles.
    const full = withTest({ kind: "full", weakest: "1.2", results: [] });
    expect(msgs(full)[0]).toContain("eng ko’p ballni Part 1.2 dan");
    expect(msgs(full)[1]).toMatch(/^Part 1\.1, 2 va 3 shundoq ham yaxshi\./);
    expect(s1.items(full).some((i) => i.kind === "results")).toBe(true);
    // Only the Part 2 entry test: the one sentence from the plan, one tile, never "mock testingizdan".
    const part2 = withTest({ kind: "part2", level: "B1", target: "B2" });
    expect(msgs(part2)).toEqual(["Part 2 testingizda B1 oldingiz. Maqsadingiz B2. Eng tez o’sishingiz aynan shu yerda, shuning uchun Part 2 dan boshlaymiz."]);
    // No test yet: screen 1 is skipped and the intro starts at screen 2.
    const none = withTest({ kind: "none" });
    expect(s1.skip!(none)).toBe(true);
    expect(s1.skip!(full)).toBe(false);
    expect(s1.skip!(part2)).toBe(false);
  });

  it("lesson 1: the right answers are Q3, 'Yo’q', B and B, and each task fixes its wrong picks", () => {
    const screens = getLessonFlow("part-2-lesson-1")!.screens;
    const choices = screens.flatMap((s) => s.items(ctx()).filter((i) => i.kind === "choice"));
    const correct = choices.map((c) => (c.kind === "choice" ? c.options.find((o) => o.correct)?.id : undefined));
    expect(correct).toEqual(["q3", "no", "b", "b"]);
    for (const c of choices) {
      if (c.kind === "choice" && c.retry) for (const o of c.options) expect(o.correct ? o.right : o.wrong).toBeTruthy();
    }
  });

  it("lesson 1 feedback follows the pick; the result line follows the retries", () => {
    const [, , fb, , fb2, , , done] = getLessonFlow("part-2-lesson-1")!.screens;
    const tone = (items: ReturnType<typeof fb.items>) => items.find((i) => i.kind === "msg")?.tone;
    expect(tone(fb.items(ctx({ "l1-2": "q3" })))).toBe("good");
    expect(tone(fb.items(ctx({ "l1-2": "q1" })))).toBe("mistake");
    expect(tone(fb2.items(ctx({ "l1-4": "yes" })))).toBe("mistake");
    expect(tone(fb2.items(ctx({ "l1-4": "no" })))).toBe("good");
    const line = (c: LessonContext) => JSON.stringify(done.items(c));
    const allRight = { "l1-2": "q3", "l1-4": "no" };
    expect(line(ctx(allRight))).toContain("Natijangiz: 4 / 4 topshiriq birinchi urinishda");
    expect(line(ctx(allRight, { "l1-6": 1 }))).toContain("Natijangiz: 3 / 4 birinchi urinishda, 4 / 4 bajarildi");
    expect(line(ctx({ "l1-2": "q1", "l1-4": "yes" }, { "l1-7": 2 }))).toContain("Natijangiz: 1 / 4 birinchi urinishda, 4 / 4 bajarildi");
  });

  it("Dilnoza's answer is the doc's (0:35)", () => {
    const audio = getLessonFlow("part-2-lesson-1")!.screens[1].items(ctx()).find((i) => i.kind === "audio");
    expect(audio).toMatchObject({ speaker: "Dilnoza", seconds: 35 });
    expect(audio && audio.kind === "audio" && audio.text).toMatch(/^My happiest day was my 18th birthday last summer\./);
  });

  it("sound hooks are empty until Umid provides the files", () => {
    expect(Object.values(SOUND_FILES).every((f) => f === null)).toBe(true);
  });
});
