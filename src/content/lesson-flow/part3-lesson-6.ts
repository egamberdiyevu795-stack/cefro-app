import { decodeTake, takePassed } from "@/domain/part3/answer-check";
import type { Item, LessonContext, LessonFlow, Part3Mode, Screen } from "./types";
import { card, msg, task } from "./part3-shared";
import { lesson7Items } from "./lesson7-items";
import { lesson7StateOf } from "./part1-2-lesson-7";

/** The 1-day plan (the exam is today or tomorrow) practises only the final test. */
export const oneDay = (ctx: Pick<LessonContext, "intro">): boolean => ctx.intro.exam.kind === "tomorrow" || ctx.intro.exam.kind === "today";

/** The three topics of lesson 6 (spec 6.2): how much help each gives. Card 4 / 5 / 7 are CEFRO's own practice cards. */
const TOPICS: ReadonlyArray<{ n: 1 | 2 | 3; card: string; mode: Part3Mode }> = [
  { n: 1, card: "p3-card-4", mode: { help: "always", ticks: true, banners: true } },
  { n: 2, card: "p3-card-5", mode: { help: "tap", ticks: true, banners: true } },
  { n: 3, card: "p3-card-7", mode: { help: "none", ticks: false, banners: false } },
];

/** What the final test kept (answers only hold short ids): lesson 4's take is in `ctx.lesson4`. */
export const finalTake = (ctx: Pick<LessonContext, "answers">) => decodeTake(ctx.answers["p3-6-3-result"] ?? ctx.answers["p3-6-3-answer"]);
export const lesson4Take = (ctx: Pick<LessonContext, "lesson4">) => decodeTake(ctx.lesson4);

/**
 * The honest milestone: every check of the final test is ✓ and, next to lesson 4's answer (when it is kept in this browser),
 * nothing got worse: no more skeleton peeks, no fewer reasons. Without lesson 4's answer only the four checks count.
 */
export function l6Passed(ctx: Pick<LessonContext, "answers" | "lesson4">): boolean {
  const now = finalTake(ctx);
  if (!now || !takePassed(now)) return false;
  const before = lesson4Take(ctx);
  if (!before) return true;
  if (now.peeks > before.peeks) return false;
  if (now.reasonCount !== undefined && before.reasonCount !== undefined && now.reasonCount < before.reasonCount) return false;
  return true;
}

/** The screens of one topic: the preparation, the answer and the result of lesson 4 (4.2 → 4.3 → 4.4) with its card in full on every screen. */
function topicScreens({ n, card: cardId, mode }: (typeof TOPICS)[number]): Screen[] {
  const id = (what: string) => `p3-6-${n}-${what}`;
  const base = { card: `p3-6-${n}`, ...(n < 3 && { skip: oneDay }) } satisfies Partial<Screen>;
  const screens: Screen[] = [
    {
      id: id("prep"),
      ...base,
      items: (): Item[] => [
        ...(n === 3
          ? [msg("Endi yakuniy sinov. Yordam deyarli yo’q: belgilash ham, tayyor sabablar ham yo’q. Skeletga qarash mumkin, lekin imtihonda bunday tugma bo’lmaydi, shuning uchun qaramaslikka harakat qiling.")]
          : [msg("Muhim: KIRISH va FOR tomonni 1 daqiqa ichida tugating. 1:00 da QARSHI (AGAINST) ga o’tgan bo’lishingiz kerak, aks holda ikkinchi tomonga vaqt qolmaydi.")]),
        { kind: "p3-prep", id: id("prep"), card: cardId, advance: true, mode },
      ],
    },
    {
      id: id("speak"),
      ...base,
      items: (): Item[] => [{ ...task(cardId), ...(mode.help === "always" && { reasons: true }) } as Item, { kind: "p3-answer", id: id("answer"), card: cardId, advance: true, mode, prep: id("prep") }],
    },
  ];
  if (n < 3) {
    screens.push(
      {
        id: id("result"),
        ...base,
        button: () => "Davom etish",
        retry: { label: "Qayta urinish", screenId: id("prep"), when: () => true },
        items: (): Item[] => [task(cardId), msg("Mana javobingiz:"), { kind: "p3-result", id: id("result"), card: cardId, from: id("answer") }],
      },
      {
        id: id("done"),
        ...base,
        later: true,
        button: () => "Davom etish",
        items: (): Item[] => [msg(`${n}/3 tayyor`)],
      },
    );
  } else {
    screens.push({
      id: id("result"),
      ...base,
      button: () => "Davom etish",
      retry: { label: "Qayta urinish", screenId: id("prep"), when: () => true },
      items: (ctx): Item[] => [
        task(cardId),
        msg(lesson4Take(ctx) ? "Mana natijangiz, 4-darsdagi birinchi to’liq javobingiz bilan yonma-yon:" : "Mana javobingiz:"),
        { kind: "p3-compare", id: id("result"), card: cardId, from: id("answer") },
        msg("Bu tekshiruv javobingiz strukturasini ko’radi. Grammatika va lug’atingizni baholamaydi."),
      ],
    });
  }
  return screens;
}

/**
 * The last lesson's free scored test (owner, 14 Dec): one real Part 3 bank topic the lessons did not practise, AI-scored once
 * per account (server/access/lesson7.ts). The page opens it from the last button when the state is "ai".
 */
export const PART3_LESSON7_TASK = "c1-part3-smartphones-under-14";
export const PART3_LESSON7_START = `/practice/part3/${PART3_LESSON7_TASK}?lesson=7`;

/** Part 3, lesson 6 (Uzbek, from docs/lessons/part3-screens.md, approved 1 Dec): Mashq va yakuniy sinov. Free, no AI scoring. */
export const PART3_LESSON_6: LessonFlow = {
  step: "part-3-lesson-6",
  title: "Part 3 · 6-dars",
  number: 6,
  next: { href: "/dashboard", small: { label: "To’liq baho olish: Part 3 mock", href: "/practice/part3" } },
  screens: [
    {
      id: "p3-6-1",
      skip: oneDay,
      button: () => "Birinchi mavzu",
      items: () => [
        msg("Endi skeletni har xil mavzularda sinaymiz. Har birida imtihondagidek: 1 daqiqa tayyorlanish, 2 daqiqa gapirish."),
        card(undefined, "1 · Oson — Children should learn to cook at school", "2 · O’rtacha — Working from home is better than working in an office", "3 · Yakuniy sinov — Every student should learn a second foreign language at school"),
        msg("Har safar yordam kamayib boradi. Oxirgi mavzu — yakuniy sinov: xuddi imtihondagidek, deyarli yordamsiz."),
      ],
    },
    ...TOPICS.flatMap(topicScreens),
    {
      id: "p3-6-done",
      finish: true,
      button: (ctx) => (lesson7StateOf(ctx) === "ai" ? "Sinovni boshlash" : "Bosh sahifaga"),
      retry: { label: "Yana urinish", screenId: "p3-6-3-prep", when: (ctx) => !l6Passed(ctx) },
      items: (ctx) => [
        l6Passed(ctx)
          ? msg(lesson4Take(ctx) ? "✓ Tabriklayman! Part 3 darslari tugadi va natijangiz 4-darsdagidan yaxshiroq." : "✓ Tabriklayman! Part 3 darslari tugadi va yakuniy sinovda hamma tekshiruvlar ✓.", "good")
          : msg("Part 3 darslari tugadi. Ba’zi joylar hali qiyin: “!” belgili joylarni yana bir marta mashq qilib ko’ring."),
        msg("Endi sizda Part 3 uchun to’liq usul bor: skelet, fikrni kengaytirish va imtihon kuni qoidalari."),
        ...lesson7Items(ctx, "3"),
      ],
    },
  ],
};
