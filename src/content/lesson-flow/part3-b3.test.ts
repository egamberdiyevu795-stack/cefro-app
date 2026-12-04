import { describe, expect, it } from "vitest";
import { LESSON_FLOWS, examFromDays, getLessonFlow, type Item, type LessonContext, type LessonFlow } from "./index";
import { PART3_B3_SPEC_TEXT } from "./part3-b3-spec-text";
import { COMPARE_COPY, COPY } from "./part3-b2-copy";
import { PART3_RULES } from "./part3-rules";
import { PART3_MAP, mapStates, previousLesson } from "./map";
import { finalTake, l6Passed, lesson4Take, oneDay } from "./part3-lesson-6";
import { getPart3Card } from "./part3-cards";
import { clearLessonRetryResults, isProgressStep } from "@/domain/lessons/progress";
import { decodeTake, encodeTake } from "@/domain/part3/answer-check";

const base: LessonContext = { intro: { exam: { kind: "none" } }, details: {}, extras: {}, roundPeeks: {}, answers: {}, mistakes: {} };
const flow5 = getLessonFlow("part-3-lesson-5")!;
const flow6 = getLessonFlow("part-3-lesson-6")!;

const take = (checks: [number, number, number, number], peeks = 0, reasons?: number) =>
  encodeTake({ seconds: 115, peeks, heard: true, checks: { both: !!checks[0], reasons: !!checks[1], conclusion: !!checks[2], own: !!checks[3] }, repeated: false, ...(reasons !== undefined && { reasonCount: reasons }) });
const ALL = [1, 1, 1, 1] as [number, number, number, number];

function words(item: Item): string[] {
  switch (item.kind) {
    case "msg": return [item.text];
    case "card": return [item.title ?? "", ...item.lines.map((l) => l.text)];
    default: return [];
  }
}
function allText(flow: LessonFlow, variants: LessonContext[]): string {
  return flow.screens.flatMap((sc) => [sc.button?.(base) ?? "", sc.retry?.label ?? "", ...variants.flatMap((v) => [sc.button?.(v) ?? "", ...sc.items(v).flatMap(words)])]).join("\n");
}
const rulesText = PART3_RULES.flatMap((r) => [r.title, r.fix, r.consequence ?? ""]).join("\n");
const copyText = [...Object.values(COMPARE_COPY).map((v) => (typeof v === "function" ? v(3) : v)), COPY.peeked(2), COPY.time("1:52"), COPY.listen, COPY.retry, COPY.checkBoth, COPY.checkConclusion, COPY.checkOwn].join("\n");

const lesson4 = take([1, 1, 0, 1], 3, 2);
const passed6: LessonContext = { ...base, lesson4, answers: { "p3-6-3-answer": take(ALL, 0, 4) } };
const failed6: LessonContext = { ...base, lesson4, answers: { "p3-6-3-answer": take([1, 0, 1, 1], 0, 1) } };
const passedNo4: LessonContext = { ...base, answers: { "p3-6-3-answer": take(ALL) } };
const oneDayCtx: LessonContext = { ...base, intro: { exam: examFromDays(1) } };
const everything = [allText(flow5, [base]), allText(flow6, [base, passed6, failed6, passedNo4, oneDayCtx]), rulesText, copyText, flow6.next.small!.label].join("\n");

describe("Part 3 lessons 5 and 6 and the map (B3)", () => {
  it("are registered after lesson 4, in order, 4 → 5 → 6 → home", () => {
    expect(LESSON_FLOWS.map((l) => l.step).slice(-3)).toEqual(["part-3-lesson-4", "part-3-lesson-5", "part-3-lesson-6"]);
    expect(flow5.next.href).toBe("/learn/part-3-lesson-6");
    expect(flow5.screens.at(-1)!.button!(base)).toBe("6-darsga o’tish");
    expect(flow6.next).toEqual({ href: "/dashboard", small: { label: "To’liq baho olish: Part 3 mock", href: "/practice/part3" } });
    expect(flow6.screens.at(-1)!.button!(base)).toBe("Bosh sahifaga");
    expect(flow6.screens.at(-1)!.finish).toBe(true);
    expect([flow5.number, flow6.number]).toEqual([5, 6]);
    for (const step of ["part-3-lesson-5", "part-3-lesson-6"]) expect(isProgressStep(step)).toBe(true);
  });

  it("the map lists lessons 0–6 in order with the spec's labels and titles", () => {
    expect(PART3_MAP.map((l) => [l.label, l.part, l.title])).toEqual([
      ["0-dars", undefined, "Part 3 haqida"],
      ["1-dars", undefined, "Ikki sir"],
      ["2-dars", "1-qism", "Skelet"],
      ["2-dars", "2-qism", "Skelet"],
      ["3-dars", undefined, "Fikrni kengaytirish"],
      ["4-dars", undefined, "To’liq javob"],
      ["5-dars", undefined, "Imtihon kuni qoidalari"],
      ["6-dars", undefined, "Mashq va yakuniy sinov"],
    ]);
    expect(mapStates({ "part-3-lesson-0": 1, "part-3-lesson-1": 1 }, PART3_MAP).slice(0, 4)).toEqual(["done", "done", "current", "next"]);
    // Lesson 1 of a 1-day plan has no lesson 0 before it (the page passes null), otherwise ‹ opens lesson 0.
    expect(previousLesson("part-3-lesson-5")).toBe("part-3-lesson-4");
    expect(previousLesson("part-3-lesson-6")).toBe("part-3-lesson-5");
  });

  it("every Uzbek string of the spec is on a screen word for word", () => {
    expect(PART3_B3_SPEC_TEXT.filter((text) => !everything.includes(text))).toEqual([]);
  });

  it("every apostrophe is the ’ of the spec", () => {
    expect(everything.split("\n").filter((line) => /[a-zA-Z]['‘]\w/.test(line) && !/"[^"]*'[^"]*"/.test(line))).toEqual([]);
  });

  it("lesson 5: nine rules, cheat sheet on the first screen, exact English words only where the spec has one sentence", () => {
    expect(PART3_RULES).toHaveLength(9);
    expect(new Set(PART3_RULES.map((r) => r.id)).size).toBe(9);
    expect(flow5.screens[0].cheatSheet).toBe(true);
    expect(flow5.screens[0].items(base).at(-1)).toEqual({ kind: "rules", set: "part3" });
    expect(PART3_RULES.filter((r) => r.words).map((r) => r.words)).toEqual([
      "On the other hand…",
      "Taking everything into account, I believe that the advantages are more important.",
      "This is because…",
    ]);
    expect(PART3_RULES.filter((r) => r.consequence === null)).toHaveLength(4);
  });

  it("lesson 6: three topics (cards 4, 5, 7) with less help each time, then the compare screen", () => {
    const find = (id: string) => flow6.screens.find((s) => s.id === id)!;
    const modeOf = (n: number) => (find(`p3-6-${n}-prep`).items(base).find((i) => i.kind === "p3-prep") as Extract<Item, { kind: "p3-prep" }>).mode;
    expect(modeOf(1)).toEqual({ help: "always", ticks: true, banners: true });
    expect(modeOf(2)).toEqual({ help: "tap", ticks: true, banners: true });
    expect(modeOf(3)).toEqual({ help: "none", ticks: false, banners: false });
    for (const n of [1, 2, 3]) expect(find(`p3-6-${n}-speak`).items(base).some((i) => i.kind === "p3-task" && i.card === ["p3-card-4", "p3-card-5", "p3-card-7"][n - 1])).toBe(true);
    expect(["p3-card-4", "p3-card-5", "p3-card-7"].every((c) => getPart3Card(c).forPoints.length === 3)).toBe(true);
    expect(find("p3-6-3-result").items(base).some((i) => i.kind === "p3-compare")).toBe(true);
    expect(find("p3-6-1-done").later).toBe(true);
    expect(find("p3-6-2-done").later).toBe(true);
  });

  it("every card of lessons 3–7 has an Uzbek meaning for each content word (tap-a-word)", () => {
    for (const id of ["p3-card-4", "p3-card-5", "p3-card-6", "p3-card-7"]) {
      const c = getPart3Card(id);
      const unknown = [...new Set([...c.forPoints, ...c.againstPoints].flatMap((p) => p.split(" ")).filter((w) => !c.meanings[w]))];
      expect(unknown.filter((w) => w.length > 3 && !["from", "should"].includes(w)), id).toEqual([]);
    }
  });

  it("1-day plan: the intro and topics 1–2 are skipped, the final test stays", () => {
    expect(oneDay(oneDayCtx)).toBe(true);
    expect(oneDay(base)).toBe(false);
    const shown = (ctx: LessonContext) => flow6.screens.filter((s) => !s.skip?.(ctx)).map((s) => s.id);
    expect(shown(oneDayCtx)).toEqual(["p3-6-3-prep", "p3-6-3-speak", "p3-6-3-result", "p3-6-done"]);
    expect(shown(base)).toHaveLength(flow6.screens.length);
  });

  it("the milestone is honest: all four checks ✓ in the final test, and nothing worse than lesson 4", () => {
    expect([l6Passed(base), l6Passed(passed6), l6Passed(failed6), l6Passed(passedNo4)]).toEqual([false, true, false, true]);
    // More peeks than lesson 4, or fewer reasons, is not an improvement.
    expect(l6Passed({ ...passed6, lesson4: take([1, 1, 1, 1], 0, 2) })).toBe(true);
    expect(l6Passed({ ...passed6, answers: { "p3-6-3-answer": take(ALL, 5, 4) } })).toBe(false);
    expect(l6Passed({ ...passed6, answers: { "p3-6-3-answer": take(ALL, 0, 1) } })).toBe(false);
    const done = flow6.screens.at(-1)!;
    const texts = (ctx: LessonContext) => done.items(ctx).map((i) => (i.kind === "msg" ? i.text : ""));
    expect(texts(passed6)[0]).toBe("✓ Tabriklayman! Part 3 darslari tugadi va natijangiz 4-darsdagidan yaxshiroq.");
    expect(texts(failed6)[0]).toContain("Ba’zi joylar hali qiyin");
    expect(texts(failed6).join()).not.toContain("Tabriklayman");
    expect(done.retry!.when(failed6)).toBe(true);
    expect(done.retry!.when(passed6)).toBe(false);
    expect(done.retry!.screenId).toBe("p3-6-3-prep");
  });

  it("lesson 6 reads lesson 4's stored take; without it only the final column is compared", () => {
    expect(lesson4Take(passed6)).toMatchObject({ peeks: 3, reasonCount: 2 });
    expect(lesson4Take(base)).toBeNull();
    const result = flow6.screens.find((s) => s.id === "p3-6-3-result")!;
    const first = (ctx: LessonContext) => result.items(ctx).filter((i) => i.kind === "msg").map((i) => (i as { text: string }).text)[0];
    expect(first(passed6)).toBe("Mana natijangiz, 4-darsdagi birinchi to’liq javobingiz bilan yonma-yon:");
    expect(first(passedNo4)).toBe("Mana javobingiz:");
    expect(finalTake(passed6)?.checks).toEqual({ both: true, reasons: true, conclusion: true, own: true });
  });

  it("the reason count survives the short id (and old ids still decode)", () => {
    expect(decodeTake(take(ALL, 1, 4))).toMatchObject({ reasonCount: 4, peeks: 1 });
    expect(decodeTake(take(ALL, 1))?.reasonCount).toBeUndefined();
    expect(/^[A-Za-z0-9_-]{1,60}$/.test(take(ALL, 1, 4))).toBe(true);
  });

  it("a retry clears only that card's take", () => {
    const results = { answers: { "p3-6-1-answer": "a", "p3-6-3-prep": "b", "p3-6-3-answer": "c", "p3-6-3-result": "d", "p3-4-result": "keep" }, roundPeeks: {}, practice: {} };
    expect(clearLessonRetryResults("part-3-lesson-6", "p3-6-3-prep", results).answers).toEqual({ "p3-6-1-answer": "a", "p3-4-result": "keep" });
    expect(clearLessonRetryResults("part-3-lesson-6", "p3-6-done", results).answers).toEqual(results.answers);
  });
});
