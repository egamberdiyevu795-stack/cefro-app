import { describe, expect, it } from "vitest";
import { getSpeakingTask } from "@/content/speaking";
import { SOUND_FILES } from "@/features/lesson-flow/sounds";
import { AZIZ, LESSON_FLOWS, examFromDays, examPlan, getLessonFlow, minutesPerDay, type IntroContext, type LessonContext } from "./index";

const intro: IntroContext = { exam: { kind: "days", days: 7, minutesPerDay: 10 } };
const ctx = (answers: Record<string, string> = {}, mistakes: Record<string, number> = {}, i: Partial<IntroContext> = {}): LessonContext => ({
  intro: { ...intro, ...i },
  details: {},
  roundPeeks: {},
  answers,
  mistakes,
});

describe("lesson flows", () => {
  it("has the intro and lessons 0, 1 and 2 and nothing else (slices 1 and 2)", () => {
    expect(LESSON_FLOWS.map((f) => f.step)).toEqual(["intro", "part-2-lesson-0", "part-2-lesson-1", "part-2-lesson-2"]);
    expect(getLessonFlow("part-2-lesson-3")).toBeUndefined();
  });

  it("every screen has lines, and every pinned task exists", () => {
    for (const flow of LESSON_FLOWS) {
      for (const screen of flow.screens) {
        expect(screen.items(ctx()).length).toBeGreaterThan(0);
        if (screen.pinned) expect(getSpeakingTask(screen.pinned.taskId)).toBeDefined();
        const moving = screen.items(ctx()).find((i) => (i.kind === "choice" || i.kind === "round") && i.advance);
        // A screen either has a button or moves on by a pick (or a passed round).
        expect(Boolean(screen.button) || Boolean(moving)).toBe(true);
      }
    }
  });

  it("the one-time intro is 3 universal screens, with nothing about a part or a score", () => {
    const screens = getLessonFlow("intro")!.screens;
    expect(screens.map((s) => s.title)).toEqual(["CEFRO qanday o’rgatadi?", "Halollik birinchi o’rinda", "Isbot va reja"]);
    expect(screens.map((s) => s.button!(ctx()))).toEqual(["Davom etish", "Davom etish", "Boshladik"]);
    const all = JSON.stringify(screens.flatMap((s) => s.items(ctx())));
    expect(all).not.toMatch(/Qayerdan boshlaymiz|testingiz|Maqsadingiz|yo’qotayotgan|Part 1|Part 2 dan/);
    // The first two screens are fixed text; the last carries the exam-date message.
    expect(screens[0].items(ctx()).filter((i) => i.kind === "msg")).toHaveLength(2);
    expect(screens[1].items(ctx()).filter((i) => i.kind === "msg")).toHaveLength(3);
  });

  it("intro screen 4 has the doc's text for 2+ days, tomorrow, today, not set and already passed", () => {
    const s4 = getLessonFlow("intro")!.screens[2];
    const second = (exam: IntroContext["exam"]) => {
      const msgs = s4.items(ctx({}, {}, { exam })).flatMap((i) => (i.kind === "msg" ? [i.text] : []));
      return msgs[1];
    };
    expect(second(examFromDays(2))).toBe("Imtihoningizga 2 kun bor ekan. Kuniga 20 daqiqa yetarli. Gazini bosing!");
    expect(second(examFromDays(1))).toBe("Imtihoningiz ertaga! Bugun eng muhim darslarni o’tamiz. Gazini bosing!");
    expect(second(examFromDays(0))).toBe("Imtihoningiz bugun! Eng kerakli qoidalarni hozir ko’rib chiqamiz.");
    expect(second({ kind: "none" })).toBe("Imtihon sanangiz hali aniq emas, shuning uchun sizga 14 kunlik reja tuzdik. Imtihon sanasini belgilasangiz, reja unga moslashadi.");
    expect(second({ kind: "passed" })).toBe("Imtihon sanangiz o’tib ketgan. Yangi sanani belgilang, reja unga moslashadi.");
  });

  it("minutes per day = remaining minutes ÷ days, rounded up to 5, at least 10; the dashboard's date states map to cases", () => {
    expect([2, 3, 4, 5, 7, 14, 30].map((d) => minutesPerDay(d))).toEqual([20, 15, 10, 10, 10, 10, 10]);
    expect(minutesPerDay(2, 100)).toBe(50);
    expect(minutesPerDay(3, 100)).toBe(35); // 33.3 → 35
    expect(examPlan({ kind: "countdown", date: "2026-12-06", days: 7, label: "in 7 days" })).toEqual({ kind: "days", days: 7, minutesPerDay: 10 });
    expect(examPlan({ kind: "countdown", date: "2026-11-30", days: 1, label: "in 1 day" })).toEqual({ kind: "tomorrow" });
    expect(examPlan({ kind: "countdown", date: "2026-11-29", days: 0, label: "today" })).toEqual({ kind: "today" });
    expect(examPlan({ kind: "ask_again", passed: "2026-11-01" })).toEqual({ kind: "passed" });
    expect(examPlan({ kind: "ask" })).toEqual({ kind: "none" });
    expect(examPlan({ kind: "skipped" })).toEqual({ kind: "none" });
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

  it("lesson 0 roadmap: the doc's first message, then one message per lesson with a bold title and no bare numbering", () => {
    const msgs = getLessonFlow("part-2-lesson-0")!.screens[2].items(ctx()).flatMap((i) => (i.kind === "msg" ? [i.text] : []));
    expect(msgs[0]).toBe("Oldinda nima bor? Part 2 javobi 3 qismdan iborat: boshi, o’rtasi va oxiri. Sizga oson bo’lishi uchun qismlarga bo’lib o’rganamiz va yodlaymiz. Pastda esa darslar ro’yxatini ko’rishingiz mumkin.");
    expect(msgs.slice(1, 9)).toEqual([
      "1-dars (3 daqiqa) — **Uchta savol**. Ko’pchilik aynan shu yerda ball yo’qotadi.",
      "2-dars (5 daqiqa) — **Javob boshi**. Har qanday mavzuning birinchi 15 soniyasida nimani gapirishni o’rganasiz.",
      "3-dars (10 daqiqa, 2 qism) — **Javob o’rtasi**. Ballni aynan shu ko’taradi.",
      "4-dars (5 daqiqa) — **Javob oxiri**. Bitta javobni har xil savolga moslashtirasiz.",
      "5-dars (4 daqiqa) — **3-savol formulasi**. Fikringizni 3 qadamda aytasiz.",
      "6-dars — **Mashq**. Osondan qiyinga.",
      "7-dars (3 daqiqa) — **Imtihon kuni qoidalari**. Nima bo’lsa ham, nima qilishni bilasiz.",
      "8-dars — **Qayta test**. Oldingi va yangi natijangizni yonma-yon ko’rasiz.",
    ]);
    expect(msgs[9]).toBe("Hammasi ~35 daqiqa. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi.");
    expect(msgs.join("\n")).not.toMatch(/^\d ·|\d · /m);
  });

  it("lesson 2 (BOSHI): screens 2.1–2.6 with the doc's buttons, three rounds, tracker and timer", () => {
    const flow = getLessonFlow("part-2-lesson-2")!;
    expect(flow.screens.map((s) => s.id)).toEqual(["l2-1", "l2-2", "l2-3", "l2-4", "l2-5", "l2-6", "l2-7", "l2-done"]);
    expect(flow.screens.map((s) => s.button?.(ctx()))).toEqual(["Strukturani ko’rish", "Misolni ko’rish", "Endi siz", "Javobimni ko’rish", undefined, "3-bosqich", "Keyingisi", "3-darsga o’tish"]);
    const msgs = (i: number) => flow.screens[i].items(ctx()).flatMap((it) => (it.kind === "msg" ? [it.text] : []));
    expect(msgs(0)).toHaveLength(4);
    expect(msgs(0)[3]).toBe("Javob boshi atigi ~15 soniya, lekin u 1-savolga javob beradi. Esingizda bo’lsin: bu shablon emas, asos.");
    expect(msgs(1)[1]).toBe("Faqat (▢) savolga qarab o’zgaradi: happy days, failures, goals… [▢] — sizning ma’lumotlaringiz, ular hech qachon o’zgarmaydi.");
    expect(msgs(5)).toEqual(["Zo’r, 1-bosqich tayyor!", "Endi so’zlarning yarmi yashirin. Butun strukturani xotiradan aytib ko’ring."]);
    expect(msgs(6)).toEqual(["✓ 2-bosqich tayyor!", "Oxirgi bosqich: faqat bosh harflar qoldi. Shundan keyin struktura sizniki."]);
    expect(msgs(7)).toHaveLength(3);
    const rounds = flow.screens.flatMap((s) => s.items(ctx()).flatMap((it) => (it.kind === "round" ? [it] : [])));
    expect(rounds.map((r) => r.round)).toEqual([1, 2, 3]);
    expect(rounds[1].afterPass).toEqual(["Ajoyib! Oxirgi bosqich qoldi: faqat bosh harflar."]);
    // BOSHI is in progress until the milestone; the timer bar fills to 0:15 there.
    expect(flow.screens.map((s) => s.boshi)).toEqual(["progress", "progress", "progress", "progress", "progress", "progress", "progress", "done"]);
    expect(flow.screens.map((s) => s.timer)).toEqual([0, 0, 0, 0, 0, 0, 0, 15]);
    expect(flow.screens[7].finish).toBe(true);
  });

  it("lesson 2.4: the button is enabled once all five details are filled, and leaving saves them", () => {
    const screen = getLessonFlow("part-2-lesson-2")!.screens[3];
    expect(screen.saveDetails).toBe(true);
    const details = { exam: "IELTS", year: "2023", age: "17", place: "home", people: "my friends" };
    const withDetails = (d: object) => ({ ...ctx(), details: d });
    expect(screen.ready!(withDetails({}))).toBe(false);
    expect(screen.ready!(withDetails({ ...details, people: "" }))).toBe(false);
    expect(screen.ready!(withDetails(details))).toBe(true);
    expect(AZIZ).toEqual({ exam: "CEFR", year: "2024", age: "18", place: "home", people: "my family" });
  });

  it("lesson 1 leads to lesson 2", () => {
    expect(getLessonFlow("part-2-lesson-1")!.next.href).toBe("/learn/part-2-lesson-2");
  });

  it("sound hooks are empty until Umid provides the files", () => {
    expect(Object.values(SOUND_FILES).every((f) => f === null)).toBe(true);
  });
});
