import { LADDER, TIER_LABEL, ladderCard, ladderIncludes } from "@/domain/part2/ladder";
import { PLACEHOLDER_COPY } from "./placeholder-copy";
import { msgs } from "./shared";
import type { Item, LessonContext, LessonFlow, Screen } from "./types";

/** Lessons 6–8: the whole answer is built (2:00). The tracker is full and the timer reads 2:00 / 2:00. */
const T = { boshi: "done", ortasi: "done", oxiri: "done", savol3: "done", timer: 120 } as const satisfies Partial<Screen>;

/** The 1-day plan (the exam is today or tomorrow) practises one card per level; every other plan all seven. */
export const oneDay = (ctx: LessonContext): boolean => ctx.intro.exam.kind === "tomorrow" || ctx.intro.exam.kind === "today";
const skipCard = (key: string) => (ctx: LessonContext) => !ladderIncludes(key, oneDay(ctx));

/** The cards this student practises, in lesson order (3 on the 1-day plan, else all 7). */
const CARD_ORDER = ["happy", "failing", "advice", "goal", "decision", "team", "tradition"] as const;
export const cardsFor = (ctx: LessonContext): string[] => CARD_ORDER.filter((key) => ladderIncludes(key, oneDay(ctx)));

/** A card's own screens: the answer map starts again for each card (grey parts, 0:00). */
const C = (key: string) => ({ card: key, timer: 0 }) as const satisfies Partial<Screen>;

/** The preparation minute and the speaking screens of one card (plan 6.2, 6.3–6.4). */
function practiceScreens(key: string): Screen[] {
  const { taskId } = ladderCard(key);
  const hard = ladderCard(key).tier === "hard";
  return [
    {
      id: `l6-${key}-prep`,
      ...C(key),
      pinned: { taskId },
      skip: skipCard(key),
      button: () => "Gapirishni boshlash",
      items: () => [
        { kind: "msg", text: "Tayyorlanish: 1 daqiqa. O’ylab oling: qaysi so’z almashadi, va 3-savolga fikringiz qanday?" },
        { kind: "prep", id: `${key}-prep`, card: key },
      ],
    },
    {
      id: `l6-${key}-speak`,
      ...C(key),
      pinned: { taskId },
      skip: skipCard(key),
      button: () => "Davom etish",
      items: (ctx): Item[] => {
        const cards = cardsFor(ctx);
        return [
          { kind: "msg", text: hard ? "Endi to’liq javobingizni ayting: 2 daqiqagacha. Qo’shilgan gaplar pastda." : "Endi to’liq javobingizni ayting: 2 daqiqagacha." },
          { kind: "practice", id: `${key}-speak`, card: key },
          // The card's end: a short "N/M tayyor" once its answer is done.
          ...(ctx.practice?.[key] !== undefined ? [{ kind: "msg", tone: "good", text: PLACEHOLDER_COPY.cardDone(cards.indexOf(key) + 1, cards.length) } as const] : []),
        ];
      },
    },
  ];
}

const TEAM_BRIDGE = [
  "Bunday mavzular kelishi ham normal holat. Bunday holatda bitta yo’l bor: butun speakingni o’zgartirmaymiz. Hikoyani ‘I’ (men) deb gapirgan edik, uni ‘we’ ga ham o’zgartirmaymiz, chunki adashib ketishingiz mumkin. Shunchaki ‘ko’prik’ (bridge) usulidan foydalanamiz.",
  "Bu usul — tayyor strukturamizga 2 ta gap qo’shib, speakingni ‘flexible’ (moslashuvchan) qilish. Eslasangiz, javobimiz 3 qismdan iborat va o’rtasi hech qachon o’zgarmaydi. Mavzu qiyin chiqsa, faqat boshiga va oxiriga bittadan gap qo’shamiz.",
  "Mavzu team haqida so’rayotgani uchun o’zimizga sherik topamiz. Tasavvur qilamiz, do’stlaringiz ismi:",
];
const TRADITION_BRIDGE = [
  "Xuddi shu ko’prik usuli. Mavzu an’ana haqida so’rayotgani uchun, oilamizda bitta an’ana borligini tasavvur qilamiz: har bir katta yutuqni birga nishonlash.",
];

/** Show → bridge → example for a hard card (plan 6.5–6.7 Team, 6.8–6.10 Tradition). No “try first” speaking. */
function adaptationScreens(key: "team" | "tradition"): Screen[] {
  const { taskId } = ladderCard(key);
  const team = key === "team";
  const skip = skipCard(key);
  return [
    {
      id: `l6-${key}-show`,
      ...C(key),
      pinned: { taskId, marks: ["cross", "cross", "check"] },
      skip,
      button: () => (team ? "Bu holatda nima qilinadi?" : "Qanday hal qilamiz?"),
      items: (): Item[] =>
        team
          ? [
              { kind: "msg", text: "Endi qiyinroq savol. Keling, strukturamizni shu savolga qo’yib ko’rib chiqamiz:" },
              { kind: "ladder-text", card: key, part: "own" },
              { kind: "card", lines: [{ text: "jamoa yo’q · rol yo’q", mark: "cross" }] },
              { kind: "msg", text: "Ko’rdingizmi? Hikoyada jamoa ham, rolingiz ham yo’q. 1 va 2-savolga javob chiqmayapti." },
            ]
          : [
              { kind: "msg", text: "Yana bitta qiyin mavzu. Hikoyamizda an’ana ham, oila ham yo’q, shuning uchun 1 va 2-savolga javob chiqmaydi." },
              { kind: "ladder-text", card: key, part: "own" },
              { kind: "card", lines: [{ text: "an’ana yo’q · oila yo’q", mark: "cross" }] },
            ],
    },
    {
      id: `l6-${key}-bridge`,
      ...C(key),
      pinned: { taskId },
      skip,
      button: () => "Misolni ko’rish",
      ready: (ctx) => !team || !!ctx.role,
      items: (ctx): Item[] => [
        ...msgs(...(team ? TEAM_BRIDGE : TRADITION_BRIDGE)),
        ...(team
          ? ([{ kind: "card", lines: [{ text: "Aziz" }, { text: "Sardor" }] }, { kind: "msg", text: "Rolingizni tanlang:" }, { kind: "role-form" }] as Item[])
          : []),
        ...(!team || ctx.role
          ? ([{ kind: "ladder-text", card: key, part: "bridge" }, { kind: "msg", text: "Faqat yetishmayotgan gaplarni qo’shing, qolgani o’sha-o’sha." }] as Item[])
          : []),
      ],
    },
    {
      id: `l6-${key}-example`,
      ...C(key),
      pinned: { taskId },
      skip,
      button: () => "Endi siz",
      items: (): Item[] => [
        { kind: "ladder-text", card: key, part: "example" },
        { kind: "msg", text: "Faqat 2 ta gap qo’shildi, qolgani — o’sha hikoya." },
      ],
    },
  ];
}

const flat = (keys: string[]) => keys.flatMap(practiceScreens);

/** Part 2, lesson 6 text (Uzbek): the practice ladder (6.1–6.11). Starts with the 20-second warm-up (the whole answer). */
export const PART2_LESSON_6: LessonFlow = {
  step: "part-2-lesson-6",
  title: "Part 2 · 6-dars",
  number: 6,
  next: { href: "/learn/part-2-lesson-7", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l6-warmup",
      ...T,
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "20 soniya: butun javobingizni tayanch so’zlardan eslab ko’ring." },
        { kind: "warmup", parts: ["start", "middle", "end"] },
      ],
    },
    {
      id: "l6-1",
      ...T,
      button: () => "Birinchi savol",
      items: (ctx): Item[] => [
        ...msgs(PLACEHOLDER_COPY.topicsCount(cardsFor(ctx).length)),
        ...msgs("Endi to’liq javobingizni haqiqiy savollarda sinaymiz.", "Avval oson savollar: faqat bir nechta so’z almashadi. Keyin qiyinroqlari."),
        {
          kind: "card",
          lines: (["easy", "normal", "hard"] as const).map((tier) => ({ text: `${TIER_LABEL[tier]} · ${LADDER.filter((c) => c.tier === tier).map((c) => c.short).join(", ")}` })),
        },
        ...msgs("Har bir savolda imtihondagi kabi: 1 daqiqa tayyorlanish, 2 daqiqa gapirish."),
        ...(oneDay(ctx) ? msgs("Sizda 1 kun bor: har bir darajadan bitta savol, jami 3 ta.") : []),
      ],
    },
    ...flat(["happy", "failing", "advice", "goal", "decision"]),
    ...adaptationScreens("team"),
    ...practiceScreens("team"),
    ...adaptationScreens("tradition"),
    ...practiceScreens("tradition"),
    {
      id: "l6-summary",
      ...T,
      finish: true,
      button: () => "Darhol bilib olish",
      items: (ctx): Item[] => [
        { kind: "msg", tone: "good", text: "Zo’r! Bitta javob bilan 3 xil darajadagi savollarga javob berdingiz." },
        {
          kind: "card",
          title: "Bajarilgan savollar",
          lines: LADDER.filter((c) => ctx.practice?.[c.key] !== undefined).map((c) => {
            const seconds = Math.round(ctx.practice?.[c.key] ?? 0);
            return { text: `${c.short} · ${TIER_LABEL[c.tier]} · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`, mark: "check" as const };
          }),
        },
        {
          kind: "msg",
          text: "Endi eng muhim qismlardan biriga keldik. Shu nuqtada hamma ‘Men endi Part 2 ni buzvoraman’ deb o’ylaydi, ammo imtihon kuni qoidalarini bilmaslik bosim ostida sizni aniq qiynab qo’yishi mumkin. Ularni o’rganib, har qanday holatga tayyor bo’lasiz.",
        },
      ],
    },
  ],
};
