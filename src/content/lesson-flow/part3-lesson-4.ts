import { decodePrep, decodeTake, otherSide, takePassed } from "@/domain/part3/answer-check";
import type { Item, LessonContext, LessonFlow } from "./types";
import { MAP_ALL, card, msg, task } from "./part3-shared";

const P = "p3-card-3";

/** The take lesson 4.4 judged (after the student's own ticks where nothing could be heard). */
export const l4Take = (ctx: Pick<LessonContext, "answers">) => decodeTake(ctx.answers["p3-4-result"] ?? ctx.answers["p3-4-answer"]);
/** The honest milestone: all four free checks of the whole answer are ✓. */
export const l4Passed = (ctx: Pick<LessonContext, "answers">): boolean => takePassed(l4Take(ctx));
/** The side the student chose in the preparation minute (advantages until they choose). */
export const l4Side = (ctx: Pick<LessonContext, "answers">) => decodePrep(ctx.answers["p3-4-prep"])?.side ?? "advantages";

/** Sentences of lesson 4.5 for each side: the student's conclusion (row 1, the model sentence) and the reason of the example. */
const REASON = { advantages: "it helps poor families", disadvantages: "free transport would cost the government too much money" } as const;
export const FLIP_EXAMPLE = (side: "advantages" | "disadvantages"): string => `…because ${REASON[otherSide(side)]}.`;

const conclusion = (side: "advantages" | "disadvantages", because: string) => `"Taking everything into account, I believe that the **${side}** are more important, because **${because}**."`;

/** The "full" 2-minute screens show card 3 in full; the answer map of the milestone is full only when the check passed. */
const full = (): Item => task(P);

/** Part 3, lesson 4 (Uzbek, from docs/lessons/part3-screens.md): To’liq javob (v2, approved by Umid on 4 Dec 2026). No AI scoring. */
export const PART3_LESSON_4: LessonFlow = {
  step: "part-3-lesson-4",
  title: "Part 3 · 4-dars",
  number: 4,
  // B3 adds lesson 5: its link replaces "Bosh sahifaga" here (→ /learn/part-3-lesson-5, "5-darsga o’tish" and the small "Keyinroq davom etaman").
  next: { href: "/dashboard" },
  screens: [
    {
      id: "p3-4-1",
      button: () => "Davom etish",
      items: () => [
        msg("Endi hammasini birlashtiramiz: imtihondagidek 1 daqiqa tayyorlanish va 2 daqiqa gapirish."),
        full(),
        msg("Tayyorlanish daqiqasida yozish mumkin emas. Faqat ichingizda 3 ta narsani tanlaysiz:"),
        card(undefined, "1 · Qaysi 2 ta FOR fikr?", "2 · Qaysi 2 ta AGAINST fikr?", "3 · Xulosada qaysi tomon kuchliroq?"),
        msg("Eng oson fikrlarni tanlang: sababini tez topa oladiganlaringizni."),
      ],
    },
    {
      id: "p3-4-prep",
      items: () => [
        msg("Muhim: KIRISH va FOR tomonni 1 daqiqa ichida tugating. 1:00 da QARSHI (AGAINST) ga o’tgan bo’lishingiz kerak, aks holda ikkinchi tomonga vaqt qolmaydi."),
        { kind: "p3-prep", id: "p3-4-prep", card: P, advance: true },
      ],
    },
    {
      id: "p3-4-speak",
      items: () => [full(), { kind: "p3-answer", id: "p3-4-answer", card: P, advance: true }],
    },
    {
      id: "p3-4-result",
      button: () => "Davom etish",
      retry: { label: "Qayta urinish", screenId: "p3-4-prep", when: () => true },
      items: () => [full(), msg("Mana javobingiz:"), { kind: "p3-result", id: "p3-4-result", card: P }],
    },
    {
      id: "p3-4-flip",
      button: () => "Davom etish",
      items: (ctx) => {
        const side = l4Side(ctx);
        const other = otherSide(side);
        return [
          msg(`Xulosada siz bitta tomonni tanlaysiz: sizningcha qaysi biri muhimroq, afzalliklar (advantages) mi yoki kamchiliklar (disadvantages) mi? Hozir siz ${side} ni tanladingiz.`),
          msg("Imtihonda esa ba’zan boshqa tomon sizga kuchliroq tuyuladi. Buning uchun yangi xulosa yodlash shart emas: faqat 2 ta joyni almashtirasiz. Mana shunday:"),
          card(undefined, `**Siz aytgan xulosa:** ${conclusion(side, REASON[side])}`, `**Boshqa tomon:** ${conclusion(other, "___")}`),
          msg(`Endi shu xulosani boshqa tomon uchun ovoz chiqarib ayting. Sabab o’rniga ${other === "advantages" ? "FOR" : "AGAINST"} tomondagi fikrlardan birini qo’ying. Taxminan 10 soniya.`),
          { kind: "p3-flip", id: "p3-4-flip", card: P },
        ];
      },
    },
    {
      id: "p3-4-done",
      finish: true,
      button: () => "Bosh sahifaga",
      retry: { label: "Yana urinish", screenId: "p3-4-prep", when: (ctx) => !l4Passed(ctx) },
      items: (ctx) => [
        ...(l4Passed(ctx) ? [{ kind: "p3-map", map: { ...MAP_ALL, seconds: 120 } } as Item] : []),
        l4Passed(ctx)
          ? msg("✓ Tabriklayman! Birinchi to’liq Part 3 javobingiz tayyor: 2 daqiqa.", "good")
          : msg("Birinchi to’liq urinish tugadi, lekin hali hamma qism chiqmadi, bu normal holat. “!” belgili joylarni takrorlab, yana bir marta urinib ko’ring."),
        msg("Endi uni har xil mavzularda sinab ko’ramiz: osondan qiyinga."),
        { kind: "p3-my-answer", card: P },
      ],
    },
  ],
};

