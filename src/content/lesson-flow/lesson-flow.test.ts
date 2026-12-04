import { describe, expect, it } from "vitest";
import { getSpeakingTask } from "@/content/speaking";
import { SOUND_FILES } from "@/features/lesson-flow/sounds";
import { SHERBEK, LESSON_FLOWS, examFromDays, examPlan, getLessonFlow, minutesPerDay, type IntroContext, type LessonContext } from "./index";

const intro: IntroContext = { exam: { kind: "days", days: 7, minutesPerDay: 10 } };
const ctx = (answers: Record<string, string> = {}, mistakes: Record<string, number> = {}, i: Partial<IntroContext> = {}): LessonContext => ({
  intro: { ...intro, ...i },
  details: {},
  extras: {},
  roundPeeks: {},
  answers,
  mistakes,
});

describe("lesson flows", () => {
  it("has the intro and Part 2 lessons 0 to 8 (3 in two halves)", () => {
    expect(LESSON_FLOWS.filter((f) => !f.step.startsWith("part-1-2") && !f.step.startsWith("part-3")).map((f) => f.step)).toEqual([
      "intro",
      "part-2-lesson-0",
      "part-2-lesson-1",
      "part-2-lesson-2",
      "part-2-lesson-3a",
      "part-2-lesson-3b",
      "part-2-lesson-4",
      "part-2-lesson-5",
      "part-2-lesson-bridge",
      "part-2-lesson-6",
      "part-2-lesson-7",
      "part-2-lesson-8",
    ]);
    const next = (step: string) => getLessonFlow(step)!.next.href;
    expect(["part-2-lesson-1", "part-2-lesson-2", "part-2-lesson-3a", "part-2-lesson-3b", "part-2-lesson-4"].map(next)).toEqual([
      "/learn/part-2-lesson-2",
      "/learn/part-2-lesson-3a",
      "/learn/part-2-lesson-3b",
      "/learn/part-2-lesson-4",
      "/learn/part-2-lesson-5",
    ]);
  });

  it("every screen has lines, and every pinned task exists", () => {
    for (const flow of LESSON_FLOWS) {
      for (const screen of flow.screens) {
        expect(screen.items(ctx()).length).toBeGreaterThan(0);
        if (screen.pinned) expect(getSpeakingTask(screen.pinned.taskId)).toBeDefined();
        const chosen = screen.pinnedFor?.(ctx());
        if (chosen) expect(getSpeakingTask(chosen.taskId)).toBeDefined();
        const moving = screen.items(ctx()).find((i) => (i.kind === "choice" || i.kind === "round" || i.kind === "flip" || i.kind === "p3-round") && i.advance);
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
    expect(second(examFromDays(2))).toBe("Imtihoningizga 2 kun bor ekan. Kuniga 30 daqiqa yetarli. Gazini bosing!");
    expect(second(examFromDays(1))).toBe("Imtihoningiz ertaga! Bugun eng muhim darslarni o’tamiz. Gazini bosing!");
    expect(second(examFromDays(0))).toBe("Imtihoningiz bugun! Eng kerakli qoidalarni hozir ko’rib chiqamiz.");
    expect(second({ kind: "none" })).toBe("Imtihon sanangiz hali aniq emas, shuning uchun sizga 14 kunlik reja tuzdik. Imtihon sanasini belgilasangiz, reja unga moslashadi.");
    expect(second({ kind: "passed" })).toBe("Imtihon sanangiz o’tib ketgan. Yangi sanani belgilang, reja unga moslashadi.");
  });

  it("minutes per day = remaining minutes ÷ days, rounded up to 5, at least 10; the dashboard's date states map to cases", () => {
    expect([2, 3, 4, 5, 7, 14, 30].map((d) => minutesPerDay(d))).toEqual([30, 20, 15, 15, 10, 10, 10]);
    expect(minutesPerDay(2, 100)).toBe(50);
    expect(minutesPerDay(3, 100)).toBe(35); // 33.3 → 35
    expect(examPlan({ kind: "countdown", date: "2026-12-06", days: 7, label: "7 kun qoldi" })).toEqual({ kind: "days", days: 7, minutesPerDay: 10 });
    expect(examPlan({ kind: "countdown", date: "2026-11-30", days: 1, label: "1 kun qoldi" })).toEqual({ kind: "tomorrow" });
    expect(examPlan({ kind: "countdown", date: "2026-11-29", days: 0, label: "bugun" })).toEqual({ kind: "today" });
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

  it("example students are always Sherbek and Dilnoza (1 Dec): no Jasur or Aziz in lessons 1 and 2", () => {
    for (const step of ["part-2-lesson-1", "part-2-lesson-2"]) {
      const text = JSON.stringify(getLessonFlow(step)!.screens.flatMap((sc) => sc.items(ctx())));
      expect(text, step).not.toMatch(/Jasur|Aziz/);
    }
    const audio = getLessonFlow("part-2-lesson-1")!.screens.flatMap((sc) => sc.items(ctx())).flatMap((i) => (i.kind === "audio" && i.speaker ? [i.speaker] : []));
    expect(new Set(audio)).toEqual(new Set(["Dilnoza", "Sherbek"]));
  });

  it("Dilnoza's answer is the doc's (0:35)", () => {
    const audio = getLessonFlow("part-2-lesson-1")!.screens[1].items(ctx()).find((i) => i.kind === "audio");
    expect(audio).toMatchObject({ speaker: "Dilnoza", seconds: 35 });
    expect(audio && audio.kind === "audio" && audio.text).toMatch(/^My happiest day was my 18th birthday last summer\./);
  });

  it("lesson 0 roadmap: the doc's first message, then one message per lesson with a bold title and no bare numbering", () => {
    const msgs = getLessonFlow("part-2-lesson-0")!.screens[2].items(ctx()).flatMap((i) => (i.kind === "msg" ? [i.text] : []));
    expect(msgs[0]).toBe("Oldinda nima bor? Part 2 javobi 3 qismdan iborat: boshi, o’rtasi va oxiri. Sizga oson bo’lishi uchun qismlarga bo’lib o’rganamiz va yodlaymiz. Pastda esa darslar ro’yxatini ko’rishingiz mumkin.");
    expect(msgs.slice(1, 10)).toEqual([
      "1-dars (3 daqiqa) — **Uchta savol**. Ko’pchilik aynan shu yerda ball yo’qotadi.",
      "2-dars (10–15 daqiqa) — **Javob boshi**. Har qanday mavzuning birinchi 15 soniyasida nimani gapirishni o’rganasiz.",
      "3-dars (20 daqiqa, 2 qism) — **Javob o’rtasi**. Ballni aynan shu ko’taradi.",
      "4-dars (10–15 daqiqa) — **Javob oxiri**. Bitta javobni har xil savolga moslashtirasiz.",
      "5-dars (4 daqiqa) — **3-savol formulasi**. Fikringizni 3 qadamda aytasiz.",
      "6-dars (10 daqiqa) — **Ko’prik topish**. Hikoyangizni qiyin mavzularga ham moslashtirasiz.",
      "7-dars — **Mashq**. Osondan qiyinga.",
      "8-dars (5 daqiqa) — **Imtihon kuni qoidalari**. Nima bo’lsa ham, nima qilishni bilasiz.",
      "9-dars (5 daqiqa) — **Yakuniy sinov**. Hammasini imtihondagidek bir marta sinab ko’rasiz.",
    ]);
    expect(msgs[10]).toBe("Hammasi ~1 soat. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi.");
    expect(msgs.join("\n")).not.toMatch(/^\d ·|\d · /m);
  });

  it("lesson 2 (BOSHI): screens 2.1–2.6 with the doc's buttons, three rounds, tracker and timer", () => {
    const flow = getLessonFlow("part-2-lesson-2")!;
    expect(flow.screens.map((s) => s.id)).toEqual(["l2-1", "l2-2", "l2-3", "l2-4", "l2-5", "l2-6", "l2-7", "l2-done"]);
    expect(flow.screens.map((s) => s.button?.(ctx()))).toEqual(["Strukturani ko’rish", "Misolni ko’rish", "Endi siz", "Javobimni ko’rish", undefined, "3-bosqich", "Keyingisi", "3-darsga o’tish"]);
    const msgs = (i: number) => flow.screens[i].items(ctx()).flatMap((it) => (it.kind === "msg" ? [it.text] : []));
    expect(msgs(0)).toHaveLength(4);
    expect(msgs(0)[3]).toBe("Javob boshi atigi ~15 soniya, lekin u 1-savolga javob beradi. Esingizda bo’lsin: bu shablon emas, asos.");
    expect(msgs(1)[1]).toBe(
      "Faqat [[topic:happy days]] savolga qarab o’zgaradi: happy days, failures, goals… [[gap:imtihon]] [[gap:yil]] [[gap:yosh]] [[gap:joy]] [[gap:kim bilan]] — sizning ma’lumotlaringiz, ular hech qachon o’zgarmaydi.",
    );
    // No ☐/▢ symbol anywhere in the lesson text: gaps are shown by their labels.
    expect(flow.screens.flatMap((s) => s.items(ctx())).some((i) => i.kind === "msg" && /[☐▢]/.test(i.text))).toBe(false);
    expect(msgs(5)).toEqual(["Zo’r, 1-bosqich tayyor! Endi so’zlarning faqat bosh harflari qoldi. Xotiradan aytib ko’ring."]);
    expect(msgs(6)).toEqual(["✓ 2-bosqich tayyor!", "Oxirgi bosqich: so’zlar butunlay yashirin. Shundan keyin struktura sizniki."]);
    expect(msgs(7)).toHaveLength(4); // + the notebook message
    const rounds = flow.screens.flatMap((s) => s.items(ctx()).flatMap((it) => (it.kind === "round" ? [it] : [])));
    expect(rounds.map((r) => r.round)).toEqual([1, 2, 3]);
    expect(rounds[1].afterPass).toEqual(["Ajoyib! Oxirgi bosqich qoldi: so’zlar butunlay yashiriladi."]);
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
    expect(SHERBEK).toEqual({ exam: "CEFR", year: "2024", age: "18", place: "home", people: "my family" });
  });

  it("lesson 1 leads to lesson 2", () => {
    expect(getLessonFlow("part-2-lesson-1")!.next.href).toBe("/learn/part-2-lesson-2");
  });

  it("sound hooks are empty until Umid provides the files", () => {
    expect(Object.values(SOUND_FILES).every((f) => f === null)).toBe(true);
  });

  const flowItems = (step: string, c: LessonContext = ctx()) => getLessonFlow(step)!.screens.flatMap((sc) => sc.items(c));
  const msgTexts = (step: string, c?: LessonContext) => flowItems(step, c).flatMap((i) => (i.kind === "msg" ? [i.text] : []));

  it("no lesson starts with a warm-up (removed 1 Dec); lessons 2–4 end with the notebook message and card", () => {
    for (const flow of LESSON_FLOWS) {
      expect(flow.screens.some((sc) => sc.id.endsWith("-warmup")), flow.step).toBe(false);
      if (flow.step !== "part-2-lesson-bridge") for (const text of msgTexts(flow.step)) expect(text).not.toMatch(/20 soniya|tayanch so’zlardan/);
    }
    expect(getLessonFlow("part-2-lesson-3a")!.screens[0].id).toBe("l3a-1");
    expect(getLessonFlow("part-2-lesson-4")!.screens[0].id).toBe("l4-1");
    for (const [step, part] of [["part-2-lesson-2", "start"], ["part-2-lesson-3a", "middle1"], ["part-2-lesson-3b", "middle"], ["part-2-lesson-4", "end"]] as const) {
      const last = getLessonFlow(step)!.screens.at(-1)!.items(ctx());
      expect(last.some((i) => i.kind === "msg" && /Daftaringizga .* qo’lda yozib qo’ying/.test(i.text))).toBe(true);
      expect(last.some((i) => i.kind === "notebook" && i.part === part)).toBe(true);
    }
    expect(getLessonFlow("part-2-lesson-5")!.screens.at(-1)!.items(ctx()).some((i) => i.kind === "notebook")).toBe(false);
  });

  it("the tracker and the 2-minute timer follow the milestones: 0:15, 0:40, 1:10, 1:30, 2:00", () => {
    const end = (step: string) => {
      const sc = getLessonFlow(step)!.screens.at(-1)!;
      return [sc.boshi, sc.ortasi, sc.oxiri, sc.savol3, sc.timer];
    };
    expect(end("part-2-lesson-2")).toEqual(["done", undefined, undefined, undefined, 15]);
    expect(end("part-2-lesson-3a")).toEqual(["done", "progress", undefined, undefined, 40]);
    expect(end("part-2-lesson-3b")).toEqual(["done", "done", undefined, undefined, 70]);
    expect(end("part-2-lesson-4")).toEqual(["done", "done", "done", undefined, 90]);
    expect(end("part-2-lesson-5")).toEqual(["done", "done", "done", "done", 120]);
    // Every screen of lessons 3–5 shows the tracker and timer.
    for (const step of ["part-2-lesson-3a", "part-2-lesson-3b", "part-2-lesson-4", "part-2-lesson-5"]) {
      for (const sc of getLessonFlow(step)!.screens) expect(sc.timer).toBeDefined();
    }
  });

  it("3a and 4 hold the button until grade, hours or the university are entered, and save them for later lessons", () => {
    const form = getLessonFlow("part-2-lesson-3a")!.screens[1];
    expect(form.saveExtras).toBe(true);
    expect(form.ready!(ctx())).toBe(false);
    expect(form.ready!({ ...ctx(), extras: { grade: "9th" } })).toBe(false);
    expect(form.ready!({ ...ctx(), extras: { grade: "9th", hours: "2" } })).toBe(true);
    const uni = getLessonFlow("part-2-lesson-4")!.screens[1];
    expect(uni.saveExtras).toBe(true);
    expect(uni.ready!(ctx())).toBe(false);
    expect(uni.ready!({ ...ctx(), extras: { university: "Westminster" } })).toBe(true);
    expect(uni.pinned).toMatchObject({ highlight: 2 });
  });

  it("3a, 3b and 4 each teach their part in rounds 1–3 (no join round in 3b); 4 adds the flip drill on the failure card", () => {
    const rounds = (step: string) => flowItems(step).flatMap((i) => (i.kind === "round" ? [[i.chunk, i.round]] : []));
    expect(rounds("part-2-lesson-3a")).toEqual([["middle1", 1], ["middle1", 2], ["middle1", 3]]);
    expect(rounds("part-2-lesson-3b")).toEqual([["middle2", 1], ["middle2", 2], ["middle2", 3]]);
    // Round 3 leads straight to the milestone.
    expect(getLessonFlow("part-2-lesson-3b")!.screens.map((sc) => sc.id)).toEqual(["l3b-1", "l3b-2", "l3b-3", "l3b-4", "l3b-done"]);
    expect(rounds("part-2-lesson-4")).toEqual([["end", 1], ["end", 2], ["end", 3]]);
    expect(flowItems("part-2-lesson-4").some((i) => i.kind === "flip")).toBe(true);
    const flipScreen = getLessonFlow("part-2-lesson-4")!.screens.find((sc) => sc.items(ctx()).some((i) => i.kind === "flip"))!;
    expect(flipScreen.pinned).toEqual({ taskId: "b2-part2-trying-and-failing", highlight: 2 });
    expect(msgTexts("part-2-lesson-3b")).not.toContain("Endi ikkala qismni birga, bir nafasda ayting.");
    // Every chunk lesson: round 2 first letters, round 3 fully hidden, with the same messages.
    for (const step of ["part-2-lesson-2", "part-2-lesson-3a", "part-2-lesson-3b", "part-2-lesson-4"]) {
      const texts = msgTexts(step);
      expect(texts, step).toContain("Zo’r, 1-bosqich tayyor! Endi so’zlarning faqat bosh harflari qoldi. Xotiradan aytib ko’ring.");
      expect(texts, step).toContain("Oxirgi bosqich: so’zlar butunlay yashirin. Shundan keyin struktura sizniki.");
      const r2 = flowItems(step).find((i) => i.kind === "round" && i.round === 2);
      expect(r2 && r2.kind === "round" && r2.afterPass, step).toEqual(["Ajoyib! Oxirgi bosqich qoldi: so’zlar butunlay yashiriladi."]);
      for (const text of texts) expect(text).not.toMatch(/yarmi yashirin|faqat bosh harflar\./);
    }
    expect(msgTexts("part-2-lesson-3a")).toContain("Berilgan strategiyani qancha yaxshi yodlasangiz, uni xohlagan mavzuga tushirish shuncha oson bo’ladi. Shuning uchun o’rta qismni yaxshilab yodlab oling. Bir marta yodlaysiz, hammasiga asqotadi.");
  });

  it("lesson 5: the formula, the failure example (Q3 pinned), the advice card to speak on, and the full answer after it", () => {
    const screens = getLessonFlow("part-2-lesson-5")!.screens;
    expect(screens.map((s) => s.id)).toEqual(["l5-1", "l5-2", "l5-3", "l5-done"]);
    expect(screens[1].pinned).toEqual({ taskId: "b2-part2-trying-and-failing", highlight: 3 });
    expect(screens[2].pinned).toEqual({ taskId: "b2-part2-advice-from-someone", highlight: 3 });
    expect(screens[2].items(ctx()).some((i) => i.kind === "speak")).toBe(true);
    expect(screens.at(-1)!.button!(ctx())).toBe("6-darsga o’tish");
    expect(screens.at(-1)!.fullAnswer).toBe(true);
    expect(getLessonFlow("part-2-lesson-4")!.screens.at(-1)!.fullAnswer).toBe(true);
    const audio = screens[1].items(ctx()).find((i) => i.kind === "audio");
    expect(audio && audio.kind === "audio" && audio.text.replace(/\*\*/g, "")).toBe(
      "I think failure can be very useful for young people, because it shows them their weak points and teaches them to work harder. For example, when I failed my first mock exam, I understood what I needed to improve, and that helped me in the real exam.",
    );
  });

  it("lessons 3–5 do not use notes in the exam, a living background, or the plan's CANCELLED ideas", () => {
    for (const step of ["part-2-lesson-3a", "part-2-lesson-3b", "part-2-lesson-4", "part-2-lesson-5"]) {
      for (const text of msgTexts(step)) expect(text).not.toMatch(/kapi|capybara|qog’ozga.*yozib oling/i);
    }
  });
});
