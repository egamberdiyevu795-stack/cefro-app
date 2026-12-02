import { describe, expect, it } from "vitest";
import { CARDS, buildAnswer } from "@/domain/part2/answer";
import { LESSON_FLOWS, getLessonFlow, type LessonContext } from "./index";
import { PART2_MAP } from "./map";

const ctx: LessonContext = { intro: { exam: { kind: "days", days: 5, minutesPerDay: 10 } }, details: {}, extras: { friend1: "Aziz" }, roundPeeks: {}, answers: {}, mistakes: {} };
const flow = getLessonFlow("part-2-lesson-bridge")!;
const text = (screenId: string) => JSON.stringify(flow.screens.find((screen) => screen.id === screenId)!.items(ctx));

describe("Part 2 lesson 6: Ko’prik topish", () => {
  it("registers between lesson 5 and practice without changing the existing practice step", () => {
    const steps = LESSON_FLOWS.map((lesson) => lesson.step);
    expect(steps.indexOf("part-2-lesson-bridge")).toBe(steps.indexOf("part-2-lesson-5") + 1);
    expect(steps.indexOf("part-2-lesson-6")).toBe(steps.indexOf("part-2-lesson-bridge") + 1);
    expect(getLessonFlow("part-2-lesson-5")!.next.href).toBe("/learn/part-2-lesson-bridge");
    expect(flow.next.href).toBe("/learn/part-2-lesson-6");
    expect(PART2_MAP.slice(-4).map((lesson) => [lesson.step, lesson.label, lesson.title])).toEqual([
      ["part-2-lesson-bridge", "6-dars", "Ko’prik topish"],
      ["part-2-lesson-6", "7-dars", "Mashq"],
      ["part-2-lesson-7", "8-dars", "Imtihon kuni qoidalari"],
      ["part-2-lesson-8", "9-dars", "Yakuniy sinov"],
    ]);
  });

  it("keeps the approved tradition END line", () => {
    const tradition = CARDS.find((card) => card.taskId === "b2-part2-a-tradition")!;
    expect(buildAnswer(tradition, "happy").end.map((sentence) => sentence.text)).toContain(
      "That evening, my whole family celebrated my result together at a big dinner, and what I enjoy most is that everyone feels proud of each other.",
    );
  });

  it("copies the approved Uzbek messages and completion condition word for word", () => {
    expect(text("bridge-6-1")).toContain("Hozirgacha hikoyangiz ko’p mavzularga mos keldi. Lekin ba’zi mavzular boshqacha: masalan, “sir”, “kelishmovchilik” yoki “kechirish”.");
    expect(text("bridge-6-2")).toContain("Har qanday mavzu uchun shu xaritadan 1 ta odam va 1 ta lahzani tanlaysiz. Ko’prik shundan chiqadi.");
    expect(text("bridge-6-3-pick")).toContain("1-qadam: savollar “kim bilan”, “nega aytdingiz” va “qanday his qildingiz” deb so’rayapti. 2-qadam: xaritadan qaysi juftlik eng yaxshi mos keladi?");
    expect(text("bridge-6-4-pair")).toContain("To’g’ri! Ko’p oilada farzand qaysi yo’nalishni tanlashi haqida bahs bo’ladi.");
    expect(text("bridge-6-5")).toContain("Oxirgi misol, endi yordamsiz. 1 daqiqa o’ylang, keyin faqat 2 ta ko’prik gapni ayting: BOSHIdagi va OXIRIdagi.");
    expect(text("bridge-6-6")).toContain("Tayyorlanish vaqtida 20 soniyada ko’prik topilmasa, majburlamang. Savolga javob bermaydigan ko’prik ballni tushiradi.");
    const done = flow.screens.find((screen) => screen.id === "bridge-6-7")!;
    expect(JSON.stringify(done.items({ ...ctx, answers: { "bridge-forgive-attempt": "yes-yes" } }))).toContain("✓ Tabriklayman! Endi ko’prikni o’zingiz topa olasiz.");
    expect(JSON.stringify(done.items({ ...ctx, answers: { "bridge-forgive-attempt": "no-yes" } }))).toContain("Ko’prik topish usulini o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: keyingi darsda yangi mavzularda yana mashq qilamiz.");
  });

  it("keeps the story map, required student input, tap-start timers, free speech and retry fallback", () => {
    const map = flow.screens.find((screen) => screen.id === "bridge-6-2")!.items(ctx);
    expect(map.find((item) => item.kind === "bridge-map")).toBeDefined();
    const screen = flow.screens.find((item) => item.id === "bridge-6-5")!;
    const prep = screen.items(ctx).find((item) => item.kind === "prep");
    expect(prep).toMatchObject({ kind: "prep", startOnTap: true, mapPeek: true });
    expect(screen.items(ctx).some((item) => item.kind === "bridge-attempt")).toBe(true);
    expect(flow.screens.find((item) => item.id === "bridge-6-7")!.retry?.when({ ...ctx, answers: { "bridge-forgive-attempt": "no-yes" } })).toBe(true);
    expect(flow.screens.find((item) => item.id === "bridge-6-7")!.retry?.when({ ...ctx, answers: { "bridge-forgive-attempt": "yes-yes" } })).toBe(false);
    expect(text("bridge-6-4-say")).toContain("bridge-disagreement-speak");
    expect(text("bridge-6-4-say")).toContain("medicine");
  });
});
