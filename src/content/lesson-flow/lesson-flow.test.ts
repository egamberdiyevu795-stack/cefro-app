import { describe, expect, it } from "vitest";
import { getSpeakingTask } from "@/content/speaking";
import { SOUND_FILES } from "@/features/lesson-flow/sounds";
import { LESSON_FLOWS, getLessonFlow, type IntroContext, type LessonContext } from "./index";
import { strongPartsText } from "./intro";
import { answerForCard, endForCard, ladderCard, q1Sentences, RULES } from "./index";
import { endSentences, middle1Sentences, middle2Sentences, plain, startSentences } from "./answer";

const intro: IntroContext = { weakest: "2", results: [], daysToExam: 7, minutesPerDay: 25 };
const ctx = (answers: Record<string, string> = {}, mistakes: Record<string, number> = {}, i: Partial<IntroContext> = {}): LessonContext => ({
  intro: { ...intro, ...i },
  answers,
  mistakes,
  details: {},
  review: {},
  done: {},
  times: {},
});

describe("lesson flows", () => {
  it("has the intro and Part 2 lessons 0 to 8 (3 is in two halves)", () => {
    expect(LESSON_FLOWS.map((f) => f.step)).toEqual([
      "intro",
      "part-2-lesson-0",
      "part-2-lesson-1",
      "part-2-lesson-2",
      "part-2-lesson-3a",
      "part-2-lesson-3b",
      "part-2-lesson-4",
      "part-2-lesson-5",
      "part-2-lesson-6",
      "part-2-lesson-7",
      "part-2-lesson-8",
    ]);
  });

  it("the lessons lead into each other: 1 → 2 → 3a → 3b → 4 → 5 → 6 → 7 → 8", () => {
    const next = (step: string) => getLessonFlow(step)!.next.href;
    expect(next("part-2-lesson-1")).toBe("/learn/part-2-lesson-2");
    expect(next("part-2-lesson-2")).toBe("/learn/part-2-lesson-3a");
    expect(next("part-2-lesson-3a")).toBe("/learn/part-2-lesson-3b");
    expect(next("part-2-lesson-3b")).toBe("/learn/part-2-lesson-4");
    expect(next("part-2-lesson-4")).toBe("/learn/part-2-lesson-5");
    expect(next("part-2-lesson-5")).toBe("/learn/part-2-lesson-6");
    expect(next("part-2-lesson-6")).toBe("/learn/part-2-lesson-7");
    expect(next("part-2-lesson-7")).toBe("/learn/part-2-lesson-8");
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
    expect(fb.shape!(ctx({ "l1-2": "q3" }))).toBe("correct");
    expect(fb.shape!(ctx({ "l1-2": "q1" }))).toBe("mistake");
    expect(fb2.shape!(ctx({ "l1-4": "yes" }))).toBe("mistake");
    const line = (c: LessonContext) => JSON.stringify(done.items(c));
    expect(line(ctx())).toContain("2 / 2 topshiriq birinchi urinishda");
    expect(line(ctx({}, { "l1-6": 1 }))).toContain("2 / 2 topshiriq bajarildi");
  });

  it("sound hooks are empty until Umid provides the files", () => {
    expect(Object.values(SOUND_FILES).every((f) => f === null)).toBe(true);
  });

  const itemsOf = (step: string, c: LessonContext = ctx()) => getLessonFlow(step)!.screens.flatMap((sc) => sc.items(c));
  const texts = (step: string, c?: LessonContext) => itemsOf(step, c).filter((i) => i.kind === "msg").map((i) => (i.kind === "msg" ? i.text : ""));

  it("lessons 3–5 start with the 20-second warm-up; lessons 2–4 end with the notebook message", () => {
    for (const step of ["part-2-lesson-3a", "part-2-lesson-4", "part-2-lesson-5", "part-2-lesson-6"]) {
      const first = getLessonFlow(step)!.screens[0].items(ctx());
      const warm = first.find((i) => i.kind === "warmup");
      expect(warm && warm.kind === "warmup" && warm.seconds).toBe(20);
    }
    // Lesson 4 recalls BOSHI and O’RTASI from cue words.
    const l4 = getLessonFlow("part-2-lesson-4")!.screens[0].items(ctx()).find((i) => i.kind === "warmup");
    expect(l4 && l4.kind === "warmup" && l4.cues.map((c) => c.name)).toEqual(["BOSHI", "O’RTASI"]);
    for (const [step, part] of [["part-2-lesson-2", "BOSHI"], ["part-2-lesson-3b", "O’RTASI"], ["part-2-lesson-4", "OXIRI"]] as const) {
      const screens = getLessonFlow(step)!.screens;
      const lastText = screens[screens.length - 1].items(ctx()).filter((i) => i.kind === "msg").map((i) => (i.kind === "msg" ? i.text : ""));
      expect(lastText.some((t) => t.includes("daftaringizga") || t.includes("Daftaringizga")) && lastText.some((t) => t.includes(part))).toBe(true);
    }
    // No doubled “ni” in the notebook message.
    for (const step of ["part-2-lesson-2", "part-2-lesson-3b", "part-2-lesson-4"]) {
      expect(texts(step).some((t) => / ni ni /.test(t))).toBe(false);
    }
    // Lesson 5 and the lessons before it have no notebook message where the plan has none.
    expect(texts("part-2-lesson-5").some((t) => /daftar/i.test(t))).toBe(false);
  });

  it("the tracker and timer follow the milestones: 0:15, 0:40, 1:10, 1:30, 2:00", () => {
    const finish = (step: string) => getLessonFlow(step)!.screens.findLast((sc) => sc.tracker)?.tracker;
    expect(finish("part-2-lesson-2")).toEqual({ states: ["done", "todo", "todo", "todo"], seconds: 15 });
    expect(finish("part-2-lesson-3a")?.seconds).toBe(40);
    expect(finish("part-2-lesson-3b")).toEqual({ states: ["done", "done", "todo", "todo"], seconds: 70 });
    expect(finish("part-2-lesson-4")?.seconds).toBe(90);
    expect(finish("part-2-lesson-5")).toEqual({ states: ["done", "done", "done", "done"], seconds: 120 });
    expect(getLessonFlow("part-2-lesson-2")!.tracker).toEqual({ states: ["current", "todo", "todo", "todo"], seconds: 0 });
  });

  it("lesson 2: the button after the details waits for all five; the student's START uses them", () => {
    const [, , , details, own] = getLessonFlow("part-2-lesson-2")!.screens;
    expect(details.ready!(ctx())).toBe(false);
    const filled = { ...ctx(), details: { exam: "IELTS", year: "2022", age: "17", where: "school", who: "my parents" } };
    expect(details.ready!(filled)).toBe(true);
    expect(details.ready!({ ...filled, details: { ...filled.details, year: "22" } })).toBe(false);
    expect(plain(startSentences(filled.details))).toBe(
      "I have had many happy days, but this one is special for me. It was the day when I got my IELTS exam result. This happened in 2022, when I was 17 years old. I was at school with my parents when I saw the result.",
    );
    // The rounds item is on the same screen and the button waits for it.
    expect(own.items(filled).some((i) => i.kind === "rounds")).toBe(true);
    expect(own.ready!(filled)).toBe(false);
    expect(own.ready!({ ...filled, done: { "start-rounds": true } })).toBe(true);
  });

  it("the master answer matches the plan word for word (MIDDLE with grade 9th and 2 hours)", () => {
    const d = { grade: "9th", hours: "2" };
    expect(plain(middle1Sentences(d))).toBe(
      "Back in 9th grade, my teacher advised me to learn a foreign language. At that time, I did not realise how important this advice was. If my teacher had not given me this advice, I would never have started learning English. Although it was not easy, I studied for 2 hours every day.",
    );
    expect(plain(middle2Sentences())).toBe(
      "I put a lot of effort into my studies, but sometimes I wanted to give up, especially when I got a low score in my first mock exam. However, instead of giving up, I focused on my weak points. Step by step, I made significant progress, and I felt ready.",
    );
    expect(plain(endSentences({ university: "the university of my dreams" }, "happy"))).toBe(
      "When I saw my result, I could not believe my eyes, because it was the score I had dreamed of. I was so happy that I could not sleep that night. Thanks to this result, I was accepted to the university of my dreams. That is why this was the happiest day of my life.",
    );
    // The flip drill: the same END with the five words of the bad set.
    expect(plain(endSentences({ university: "X" }, "bad"))).toBe(
      "When I saw my result, I could not believe my eyes, because it was much lower than I had expected. I was so upset that I could not sleep that night. Because of this result, I was not accepted to X. That is why this was the worst day of my life.",
    );
  });

  it("score lines carry a one-line reason, at most ~5 per chunk", () => {
    const chunks = [startSentences({}), middle1Sentences({}), middle2Sentences(), endSentences({}, "happy")];
    for (const sentences of chunks) {
      const lines = sentences.flat().filter((p) => p.k === "score");
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.length).toBeLessThanOrEqual(6);
      for (const p of lines) expect(p.why).toBeTruthy();
    }
  });

  it("3a asks grade and hours before the text; 3b ends with the join round (7 cue words) and the middle milestone", () => {
    const [, , form, text] = getLessonFlow("part-2-lesson-3a")!.screens;
    expect(form.ready!(ctx())).toBe(false);
    expect(form.ready!({ ...ctx(), details: { grade: "9th", hours: "2" } })).toBe(true);
    expect(text.ready!(ctx())).toBe(false);
    const join = itemsOf("part-2-lesson-3b").find((i) => i.kind === "join");
    expect(join && join.kind === "join" && join.cues).toEqual(["teacher", "realise", "if", "although", "effort", "instead", "progress"]);
    expect(texts("part-2-lesson-3a")).toContain("Javobingizning 40 soniyasi tayyor. Yana bitta qismdan so’ng, eng muhim qism ham tugaydi.");
    expect(texts("part-2-lesson-3b")).toContain("✓ Eng muhim qism tayyor! Ballni ko’taradigan barcha grammatika endi sizda.");
  });

  it("lesson 4 shows the rounds only after the university is entered and confirmed; lesson 4 and 5 end with the full answer", () => {
    const screen = getLessonFlow("part-2-lesson-4")!.screens[2];
    expect(screen.items(ctx()).some((i) => i.kind === "rounds")).toBe(false);
    const c = { ...ctx(), details: { university: "Westminster" }, done: { "end-details": true } };
    expect(screen.items(c).some((i) => i.kind === "rounds")).toBe(true);
    expect(getLessonFlow("part-2-lesson-4")!.screens.at(-1)!.fullAnswer).toEqual(["start", "middle", "end"]);
    expect(getLessonFlow("part-2-lesson-5")!.screens.at(-1)!.fullAnswer).toEqual(["start", "middle", "end", "q3"]);
  });

  it("lesson 5: the speaking check listens for people, because and for example, in 30 seconds with a 20-second floor", () => {
    const speak = itemsOf("part-2-lesson-5").find((i) => i.kind === "speak");
    expect(speak && speak.kind === "speak" && [speak.seconds, speak.minSeconds]).toEqual([30, 20]);
    expect(speak && speak.kind === "speak" && speak.steps.map((s) => s.id)).toEqual(["people", "because", "example"]);
  });

  it("no Part 2 lesson says notes are allowed in the exam", () => {
    for (const flow of LESSON_FLOWS) {
      for (const sc of flow.screens) {
        for (const item of sc.items(ctx())) if (item.kind === "msg") expect(item.text).not.toMatch(/imtihonda.*(yozib olish mumkin|qaydlar)/i);
      }
    }
  });

  describe("lessons 6, 7 and 8", () => {
    const visible = (c: LessonContext) => getLessonFlow("part-2-lesson-6")!.screens.filter((sc) => !sc.skip?.(c));
    const pinnedIds = (c: LessonContext) => visible(c).map((sc) => sc.pinned?.taskId).filter(Boolean);

    it("lesson 6: warm-up first, then 6.1 with the three levels; all 7 cards on a longer plan, 3 on the 1-day plan", () => {
      const l6 = getLessonFlow("part-2-lesson-6")!;
      const first = l6.screens[0].items(ctx());
      expect(first.some((i) => i.kind === "warmup" && i.seconds === 20)).toBe(true);
      const card = l6.screens[1].items(ctx()).find((i) => i.kind === "card");
      expect(card && card.kind === "card" && card.lines.map((l) => l.text)).toEqual([
        "Oson · Happy day, Trying and failing",
        "O’rtacha · Advice, Goal, Decision",
        "Qiyin · Team, Tradition",
      ]);
      const speak = (c: LessonContext) => visible(c).filter((sc) => sc.id.endsWith("-speak")).length;
      expect(speak(ctx())).toBe(7);
      expect(speak(ctx({}, {}, { daysToExam: 1 }))).toBe(3);
      expect(new Set(pinnedIds(ctx({}, {}, { daysToExam: 1 })))).toEqual(
        new Set(["b2-part2-happy-day", "b2-part2-advice-from-someone", "b2-part2-working-in-a-team"]),
      );
    });

    it("lesson 6: easy cards show the slot words, hard cards none; each practice screen has the emergency exit and the Q3 check", () => {
      const l6 = getLessonFlow("part-2-lesson-6")!;
      const prep = (id: string) => l6.screens.find((sc) => sc.id === id)!.items(ctx()).find((i) => i.kind === "prep");
      expect(prep("l6-happy-prep") && "help" in prep("l6-happy-prep")!).toBe(true);
      expect(prep("l6-team-prep") && "help" in prep("l6-team-prep")!).toBe(false);
      const practice = l6.screens.find((sc) => sc.id === "l6-failing-speak")!.items(ctx()).find((i) => i.kind === "practice");
      expect(practice && practice.kind === "practice" && practice.exit).toBe("In the end, I got my result, and it was the worst day of my life.");
      expect(practice && practice.kind === "practice" && practice.steps.map((s) => s.id)).toEqual(["people", "because", "example"]);
    });

    it("lesson 6: hard cards go show → bridge → example before speaking, and the middle never changes", () => {
      const ids = getLessonFlow("part-2-lesson-6")!.screens.map((sc) => sc.id);
      for (const key of ["team", "tradition"]) {
        const at = (name: string) => ids.indexOf(`l6-${key}-${name}`);
        expect(at("show")).toBeLessThan(at("bridge"));
        expect(at("bridge")).toBeLessThan(at("example"));
        expect(at("example")).toBeLessThan(at("prep"));
        expect(at("prep")).toBeLessThan(at("speak"));
      }
      const d = { exam: "IELTS", year: "2020", age: "17", where: "school", who: "my parents", grade: "9th", hours: "2", university: "Westminster", role: "to plan our study" };
      for (const key of ["happy", "failing", "advice", "goal", "decision", "team", "tradition"]) {
        const a = answerForCard(ladderCard(key), d);
        expect(plain(a.middle)).toBe(plain([...middle1Sentences(d), ...middle2Sentences()]));
      }
      expect(plain(q1Sentences(ladderCard("team"), d))).toBe("The task was to prepare for IELTS with my friends Aziz and Sardor, and my role was to plan our study.");
      expect(plain(endForCard(ladderCard("tradition"), d))).toContain("That evening, my whole family celebrated my result together, and I enjoyed it a lot.");
      expect(plain(endForCard(ladderCard("team"), d))).toContain("best team experience of my life");
      expect(plain(endForCard(ladderCard("failing"), d))).toContain("worst day of my life");
    });

    it("lesson 6 summary lists each finished card with its level and time", () => {
      const c = { ...ctx(), done: { "happy-speak": true, "team-speak": true }, times: { "happy-speak": 118, "team-speak": 125 } };
      const summary = getLessonFlow("part-2-lesson-6")!.screens.at(-1)!.items(c).find((i) => i.kind === "card");
      expect(summary && summary.kind === "card" && summary.lines.map((l) => l.text)).toEqual(["Happy day · Oson · 1:58", "Team · Qiyin · 2:05"]);
    });

    it("lesson 7: eight rules, the cheat sheet, and no emoji", () => {
      expect(RULES).toHaveLength(8);
      expect(RULES.map((r) => r.id)).toEqual(["exit", "bridge", "forgot", "blank", "q3", "grammar", "prep", "early"]);
      const l7 = getLessonFlow("part-2-lesson-7")!;
      expect(l7.screens[0].button?.(ctx())).toBe("Hammasini o’qib chiqdim");
      expect(l7.screens[0].cheatSheet).toBe(true);
      expect(l7.screens[0].items(ctx()).some((i) => i.kind === "rules")).toBe(true);
      const prep = RULES.find((r) => r.id === "prep")!;
      expect(prep.fix).toMatch(/Qog’ozga yozish mumkin emas/);
      for (const r of RULES) expect(JSON.stringify(r)).not.toMatch(/\p{Extended_Pictographic}/u);
    });

    it("lesson 8 is one screen whose button opens the practice page (the page sets the card)", () => {
      const l8 = getLessonFlow("part-2-lesson-8")!;
      expect(l8.screens).toHaveLength(1);
      expect(l8.screens[0].button?.(ctx())).toBe("Testni boshlash");
      expect(l8.next.href).toMatch(/^\/practice\/speaking\//);
    });
  });
});
