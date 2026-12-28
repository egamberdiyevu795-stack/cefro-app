import { PART12_SPOTS, levelStep } from "./level-up";
import { betterBits } from "./phrases";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import { LIVE_36_FLASH_FIXTURES } from "../../../test/fixtures/live-3.6-flash";
import { explainMultilevel } from "./explain";
import { ExplanationCard } from "./ExplanationCard";
import { focusLessonHref, partOfStep } from "./href";
import { QUICK_WIN_TEXT } from "./quick-win-copy";
import { mockTeacherReportOf, splitSentence, teacherReportOf, type TeacherReport } from "./teacher-report";
import { TEACHER_REPORT_COPY } from "./teacher-report-copy";
import { BoldMarked } from "./TeacherReportCard";
import type { StoredQuickWins } from "./quick-wins";

function ml(over: { topicCap?: number; languageCap?: number; statuses?: string[]; evidence?: string[]; onTopic?: number } = {}): MultilevelResult {
  const r = structuredClone(LIVE_36_FLASH_FIXTURES["A2-b1-all-three"].runs[0].evaluation.result) as MultilevelResult;
  r.assessment.questions.forEach((q, i) => {
    (q as { status: string }).status = over.statuses?.[i] ?? "on_topic";
    q.evidence = over.evidence?.[i] ?? "";
  });
  const topicCap = over.topicCap ?? 5;
  const languageCap = over.languageCap ?? 5;
  const band = Math.min(topicCap, languageCap);
  Object.assign(r.scoring, { topic_cap: topicCap, language_cap: languageCap, band, band_max: 5, target_band: 4, meets_target: band >= 4, zero_reason: null, on_topic_count: over.onTopic ?? 3 });
  r.assessment.errors = [];
  r.assessment.error_patterns = [];
  return r;
}

const missed = () => ml({ topicCap: 2, languageCap: 4, statuses: ["on_topic", "off_topic", "missing"], evidence: ["", "I like football a lot", ""], onTopic: 1 });

describe("teacher report (task C)", () => {
  it("splits Umid's approved sentence: the first sentence is the problem, the rest the action", () => {
    expect(splitSentence(QUICK_WIN_TEXT["QW-2-Q3STORY"])).toEqual({
      problem: "3-savolda shaxsiy voqeangizni aytib berdingiz.",
      action: "Bu yerda umumiy mulohaza kerak: 'I think people… because… For example…'",
    });
    expect(splitSentence("Bitta gap.")).toEqual({ problem: "Bitta gap.", action: null });
  });

  it("the main problem is the biggest quick win, with the student's words and the lesson that teaches it", () => {
    const report = teacherReportOf(explainMultilevel(missed(), "2"))!;
    expect(report.main.key).toBe("QW-2-MISSQ:2");
    expect(report.main.problem).toBe("Siz 2-savolni tashlab ketdingiz.");
    expect(report.main.quote).toBe("I like football a lot");
    expect(report.main.lesson.step).toBe("part-2-lesson-4"); // the lesson for Q2, though the course is not finished
    expect(report.main.lessonHref).toBe("/learn?dars=part-2-lesson-4");
    expect(report.others.map((o) => o.key)).toEqual(["QW-2-MISSQ:3"]);
    expect(report.others[0].lesson.step).toBe("part-2-lesson-5");
    expect(report.main.aiText).toBe(false);
  });

  it("the better answer is the student's own words one step up; no AI rewrite and an answer of theirs: no button", () => {
    const stored: StoredQuickWins = { quickWins: [], weaknesses: [], better: "I like football **because it keeps me healthy**." };
    expect(teacherReportOf(explainMultilevel(missed(), "2", [], { quickWins: stored }))!.main).toMatchObject({ better: stored.better, betterKind: "own" });
    expect(teacherReportOf(explainMultilevel(missed(), "2"))!.main).toMatchObject({ better: null, betterKind: null }); // never a full model answer in its place
  });

  it("a skipped question (nothing to raise) shows a model answer, under its own label", () => {
    const e = explainMultilevel(missed(), "2");
    const skipped = { ...e, quickWins: [{ ...e.quickWins[0], quote: null as unknown as string }], reasons: e.reasons.map((r) => ({ ...r, modelAnswer: "In general, people need friends more than money." })) };
    expect(teacherReportOf(skipped)!.main).toMatchObject({ better: "In general, people need friends more than money.", betterKind: "model" });
  });

  it("the card bolds only the changed words", () => {
    const stored: StoredQuickWins = { quickWins: [], weaknesses: [], better: "I like football **because it keeps me healthy**." };
    const html = renderToStaticMarkup(createElement(BoldMarked, { text: stored.better! }));
    expect(html).toBe("<span>I like football </span><strong class=\"font-semibold\">because it keeps me healthy</strong><span>.</span>");
    expect(renderToStaticMarkup(createElement(BoldMarked, { text: "odd ** mark" }))).toBe("odd  mark");
  });

  it("the model's Uzbek advice replaces the approved lines only when it reached the page (TEACHER_REPORT_AI_TEXT)", () => {
    const stored: StoredQuickWins = { quickWins: [], weaknesses: [], advice: { blocker: "A", action: "B" } };
    const e = explainMultilevel(missed(), "2", [], { quickWins: stored });
    expect(teacherReportOf(e, { aiText: true })!.main).toMatchObject({ problem: "A", action: "B", aiText: true });
    expect(teacherReportOf(e, { aiText: false })!.main.aiText).toBe(false);
  });

  it("nothing to fix on target: no report", () => {
    expect(teacherReportOf(explainMultilevel(ml({}), "2"))).toBeNull();
  });

  it("the mock report opens the chosen part and lists each other part's main problem, named by its part", () => {
    const e2 = explainMultilevel(missed(), "2");
    const e11 = explainMultilevel(ml({ topicCap: 3, languageCap: 5, statuses: ["on_topic", "missing", "on_topic"], onTopic: 2 }), "1.1");
    const r = mockTeacherReportOf([{ part: "1.1", explanation: e11 }, { part: "2", explanation: e2 }], "2")!;
    expect(r.part).toBe("2");
    expect(r.others).toHaveLength(1);
    expect(r.others[0].problem.startsWith("Part 1.1 · ")).toBe(true);
    expect(r.others[0].lessonHref.startsWith("/learn?part=1.1&dars=part-1-1-")).toBe(true);
  });

  it("the part page shows the card: approved title, retry, and the lesson link to the course page", () => {
    const html = renderToStaticMarkup(createElement(ExplanationCard, { explanation: explainMultilevel(missed(), "2"), quickWins: true, retry: "/practice/x?retry=a" }));
    expect(html).toContain('data-testid="teacher-report"');
    expect(html).toContain(TEACHER_REPORT_COPY.mainTitle);
    expect(html).toContain(TEACHER_REPORT_COPY.retry);
    expect(html).toContain("/learn?dars=part-2-lesson-4");
    expect(html).not.toContain('data-testid="explanation"'); // "Nega X, Y emas?" no longer repeats it below (26 Dec)
  });

  it("every question answered: 'answer every question' is never a reason, and the ladder speaks of one reason (Umid, 26 Dec)", () => {
    const r = ml({ topicCap: 4, languageCap: 4, onTopic: 3 });
    const e = explainMultilevel(r, "1.2");
    expect(e.reasons.map((x) => x.kind)).toEqual(["language"]);
    expect(e.ladder?.text ?? "").not.toContain("Ikkala");
    // A question really missed is still a reason.
    expect(explainMultilevel(missed(), "2").reasons[0].kind).toBe("questions");
  });
});

describe("course links", () => {
  it("each part's course page with the lesson highlighted", () => {
    expect(focusLessonHref("1.2", "part-1-2-lesson-3")).toBe("/learn?part=1.2&dars=part-1-2-lesson-3");
    expect(focusLessonHref("3", "part-3-lesson-2b")).toBe("/learn/part-3?dars=part-3-lesson-2b");
    expect(focusLessonHref("2", "part-2-lesson-1", true)).toContain("mock=1");
    expect(partOfStep("part-1-1-lesson-2")).toBe("1.1");
    expect(partOfStep("intro")).toBeNull();
  });
});

describe("what the next score needs (Umid, 26 Dec)", () => {
  const strong = () => {
    const r = ml({ topicCap: 5, languageCap: 4 });
    Object.assign(r.scoring, { language_level: "B2" });
    return r;
  };

  it("a strong Part 2 held only by its level: the score, the next one, and the C1 sentences to add", () => {
    const report = teacherReportOf(explainMultilevel(strong(), "2"))!;
    expect(report).toMatchObject({ levelUp: true, taskDone: true, score: { band: 4, next: 5, max: 5 } });
    expect(report.main.problem).toContain("B2");
    expect(report.main.action).toContain("C1");
    expect(report.main.quote).toBeNull();
    expect(report.main.say.map((s) => s.pattern)).toEqual(["Had it not been for …, I would never have …", "Not only does it …, but it also …"]);
    const html = renderToStaticMarkup(createElement(ExplanationCard, { explanation: explainMultilevel(strong(), "2"), quickWins: true }));
    expect(html).toContain("5 ballgacha bitta narsa yetishmayapti");
    expect(html).toContain("ammo C1 darajadagi gaplaringiz kam. Shu 2 ta gapni yodlang");
    expect(html).not.toContain(TEACHER_REPORT_COPY.mainTitle);
    for (const s of report.main.say) for (const t of [s.example.replace(/'/g, "&#x27;"), s.uz, s.exampleUz, ...s.gaps!]) expect(html).toContain(t);
  });

  it("Part 1.2's four places (approved 26 Dec): what is already said well is praised, at most two of the others are taught", () => {
    const b1 = () => {
      const r = ml({ topicCap: 5, languageCap: 4 });
      Object.assign(r.scoring, { language_level: "B1" });
      return r;
    };
    const of = (transcript: string | null) => teacherReportOf(explainMultilevel(b1(), "1.2", [], { transcript }))!;
    const starts = (r: TeacherReport) => r.main.say.map((s) => s.pattern.slice(0, 24));
    expect(starts(of(null))).toEqual(["The most striking differ", "I believe the main reaso"]);
    const said = of("The main difference is that the first man eats salad, while the second one eats a burger. I like it.");
    expect(starts(said)).toEqual(["I believe the main reaso", "The first picture depict"]);
    expect(said.praise).toEqual(["Farqni zo’r aytdingiz."]);
    expect(said.missing!.text).toContain("Shu 2 ta gapni yodlang va Part 1.2 da");
    const all = of("The first picture depicts a market. They seem to be happy. The most striking difference is that one is outdoors, while the other is not. I believe the main reason is that it is cheap, which means that people save money.");
    expect(all.main.say).toEqual([]);
    expect(all.missing!.text).not.toContain("yodlang");
  });

  it("every sentence to memorise has a translation and a word for each gap", () => {
    for (const part of ["1.1", "1.2", "2", "3"] as const)
      for (const level of ["A2", "B1", "B2"])
        for (const s of levelStep(part, level)?.say ?? []) {
          expect(s.gaps, s.pattern).toHaveLength(s.pattern.split("…").length - 1);
          expect(s.uz && s.exampleUz, s.pattern).toBeTruthy();
        }
    for (const { say: s } of PART12_SPOTS) expect(s.gaps).toHaveLength(s.pattern.split("…").length - 1);
  });

  it("the better answer: the memorised sentences are what is marked; without them, at most 4 of the AI's changes", () => {
    const say = PART12_SPOTS.slice(0, 2).map((s) => s.say);
    const { bits, known } = betterBits("**The most striking difference is that** he eats salad, while **she** eats **a** burger.", say);
    expect(known).toBe(1);
    expect(bits.filter((b) => b.mark).map((b) => b.text)).toEqual(["The most striking difference is that", "while"]);
    const other = betterBits("I **a** b **cc** d **ddd** e **eeee** f **fffff** g", say);
    expect(other.bits.filter((b) => b.mark)).toHaveLength(4);
    expect(other.bits.map((b) => b.text).join("")).toBe("I a b cc d ddd e eeee f fffff g");
  });

  it("a mistake about the task stays the main problem, with its own words to say", () => {
    const report = teacherReportOf(explainMultilevel(missed(), "2"))!;
    expect(report.levelUp).toBe(false);
    expect(report.score).toMatchObject({ band: 2, next: 4 });
  });

  it("no invented shortcut where the level is too low for one", () => {
    const r = ml({ topicCap: 5, languageCap: 0 });
    Object.assign(r.scoring, { language_level: "below_B1", zero_reason: "below_B1" });
    expect(teacherReportOf(explainMultilevel(r, "2"))?.main.say ?? []).toEqual([]);
  });
});
