import { describe, expect, it } from "vitest";
import { CARDS, buildAnswer } from "@/domain/part2/answer";
import { LESSON_FLOWS, getLessonFlow, type LessonContext } from "./index";
import { PART2_MAP } from "./map";
import { clearBridgeRetryResults } from "@/domain/lessons/progress";

const ctx: LessonContext = { intro: { exam: { kind: "days", days: 5, minutesPerDay: 10 } }, details: {}, extras: { friend1: "Aziz" }, roundPeeks: {}, answers: {}, mistakes: {} };
const flow = getLessonFlow("part-2-lesson-bridge")!;
const text = (screenId: string) => JSON.stringify(flow.screens.find((screen) => screen.id === screenId)!.items(ctx));

describe("Part 2 lesson 6: Ko’prik topish", () => {
  it("registers between the AI test and practice without changing the existing practice step", () => {
    const steps = LESSON_FLOWS.map((lesson) => lesson.step);
    expect(steps.indexOf("part-2-lesson-bridge")).toBe(steps.indexOf("part-2-lesson-8") + 1);
    expect(steps.indexOf("part-2-lesson-6")).toBe(steps.indexOf("part-2-lesson-bridge") + 1);
    expect(getLessonFlow("part-2-lesson-8")!.next.href).toBe("/learn/part-2-lesson-bridge");
    expect(flow.next.href).toBe("/learn/part-2-lesson-6");
    expect(PART2_MAP.slice(-4).map((lesson) => [lesson.step, lesson.label, lesson.title])).toEqual([
      ["part-2-lesson-8", "6-dars", "Bepul AI tekshiruv"],
      ["part-2-lesson-bridge", "7-dars", "Ko’prik topish"],
      ["part-2-lesson-6", "8-dars", "Mashq"],
      ["part-2-lesson-7", "9-dars", "Imtihon kuni qoidalari"],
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
    expect(done.items({ ...ctx, answers: { "bridge-forgive-attempt": "yes-yes" } })[0]).toMatchObject({ kind: "msg", tone: "good", text: "✓ Tabriklayman! Endi ko’prikni o’zingiz topa olasiz." });
    expect(done.items({ ...ctx, answers: { "bridge-forgive-attempt": "no-yes" } })[0]).toMatchObject({ kind: "msg", text: "Ko’prik topish usulini o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: keyingi darsda yangi mavzularda yana mashq qilamiz." });
    expect(done.items({ ...ctx, answers: { "bridge-forgive-attempt": "no-yes" } })[0]).not.toHaveProperty("tone");
  });

  it("keeps the story map, required student input, tap-start timers, free speech and retry fallback", () => {
    const map = flow.screens.find((screen) => screen.id === "bridge-6-2")!.items(ctx);
    expect(map.find((item) => item.kind === "bridge-map")).toBeDefined();
    const screen = flow.screens.find((item) => item.id === "bridge-6-5")!;
    const prep = screen.items(ctx).find((item) => item.kind === "prep");
    expect(prep).toMatchObject({ kind: "prep", startOnTap: true, mapPeek: true, hideHelp: true });
    expect(screen.items(ctx).some((item) => item.kind === "bridge-attempt")).toBe(true);
    expect(flow.screens.find((item) => item.id === "bridge-6-7")!.retry?.when({ ...ctx, answers: { "bridge-forgive-attempt": "no-yes" } })).toBe(true);
    expect(flow.screens.find((item) => item.id === "bridge-6-7")!.retry?.when({ ...ctx, answers: { "bridge-forgive-attempt": "yes-yes" } })).toBe(false);
    expect(text("bridge-6-4-say")).toContain("bridge-disagreement-speak");
    expect(text("bridge-6-4-say")).toContain("medicine");
  });

  it("fills lesson detail placeholders and has only compact phrase buttons under answer cards", () => {
    const filled: LessonContext = { ...ctx, extras: { friend1: "Aziz", grade: "9", university: "Oxford", medicine: "medicine", hours: "3" }, details: { exam: "IELTS", year: "2026", age: "18", place: "Tashkent", people: "my family" } };
    const screens = ["bridge-6-2", "bridge-6-3-pick", "bridge-6-3-example", "bridge-6-4-pair", "bridge-6-4-start", "bridge-6-4-end", "bridge-6-4-say", "bridge-6-5", "bridge-6-5-example"];
    const studentText = screens.flatMap((id) => flow.screens.find((screen) => screen.id === id)!.items(filled)).map((item) => JSON.stringify(item)).join(" ");
    expect(studentText).not.toMatch(/\[[a-z]+\]/i);
    expect(text("bridge-6-3-pick")).toContain("[grade]"); // fallback is used only without the saved grade
    const audio = flow.screens.flatMap((screen) => screen.items(filled)).filter((item) => item.kind === "audio");
    expect(audio.flatMap((item) => item.kind === "audio" ? item.listenPhrases ?? [] : [])).toEqual(expect.arrayContaining([
      "felt ashamed", "needed support", "I felt free", "disagreement", "I had made the right choice", "resolved", "apologised", "forgave", "has become even stronger",
    ]));
    expect(audio.filter((item) => item.kind === "audio").map((item) => item.text)).not.toEqual(expect.arrayContaining(["felt ashamed", "needed support", "I felt free", "disagreement", "resolved", "apologised", "forgave"]));
  });

  it("keeps the passed result after reopening and the retry only targets the 6.5 result", () => {
    const finish = flow.screens.find((screen) => screen.id === "bridge-6-7")!;
    const passed = { "bridge-forgive-attempt": "yes-yes", "bridge-disagreement-speak": "yes-yes" };
    expect(finish.items({ ...ctx, answers: passed })[0]).toMatchObject({ tone: "good", text: "✓ Tabriklayman! Endi ko’prikni o’zingiz topa olasiz." });
    const retry = finish.retry!;
    expect(retry.when({ ...ctx, answers: { ...passed, "bridge-forgive-attempt": "no-yes" } })).toBe(true);
    // Retry invalidates the 6.5 result only; unrelated answers are retained by the player state reducer.
    expect(clearBridgeRetryResults({ ...passed, "bridge-forgive-prep": "done" })).toEqual({ "bridge-disagreement-speak": "yes-yes" });
  });
});
