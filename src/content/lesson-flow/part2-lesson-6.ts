import { CUES, TRACK } from "./answer";
import {
  LADDER,
  LEVEL_LABEL,
  ROLES,
  answerForCard,
  answerPlain,
  endForCard,
  exitSentence,
  helpLines,
  ladderCard,
  ladderIncludes,
  q1Sentences,
  type LadderCard,
} from "./cards";
import { msgs } from "./shared";
import type { FormField, Item, LessonContext, LessonFlow, Screen, SpeakStep } from "./types";

/** The Q3 formula check after each practice answer: the same three words as lesson 5. */
const Q3_STEPS: SpeakStep[] = [
  { id: "people", label: "Umumiy fikr (“people”)", words: ["people"], hint: "Umumiy fikr yo’q: “people” so’zini ishlating" },
  { id: "because", label: "Sabab (“because”)", words: ["because"], hint: "Sabab yo’q: “because” bilan sababni ayting" },
  { id: "example", label: "Misol (“for example”)", words: ["for example", "for instance"], hint: "Misol yo’q: “for example” bilan misol keltiring" },
];

const ROLE_FIELD: FormField[] = [{ id: "role", label: "Rolingiz nima edi?", type: "chips", chips: [...ROLES], english: true }];

const skipCard = (key: string) => (ctx: LessonContext) => !ladderIncludes(key, ctx.intro.daysToExam);

/** Preparation minute + speaking screens for one card (6.2 and 6.3–6.4). Hard cards get them after the adaptation. */
function practiceScreens(card: LadderCard): Screen[] {
  const skip = skipCard(card.key);
  const pinned = { taskId: card.id } as const;
  const hard = card.level === "hard";
  const help = (ctx: LessonContext) => (hard ? adaptationHelp(card, ctx) : helpLines(card, ctx.details));
  return [
    {
      id: `l6-${card.key}-prep`,
      pinned,
      skip,
      button: () => "Gapirishni boshlash",
      ready: ({ done }) => !!done[`${card.key}-prep`],
      items: (ctx): Item[] => [
        { kind: "msg", text: "Tayyorlanish: 1 daqiqa. O’ylab oling: qaysi so’z almashadi, va 3-savolga fikringiz qanday?" },
        // Easy and normal cards show the changing words; hard cards show nothing (the exam gives no help either).
        { kind: "prep", id: `${card.key}-prep`, seconds: 60, ...(hard ? {} : { help: help(ctx), helpTitle: "Yordam" }) },
      ],
    },
    {
      id: `l6-${card.key}-speak`,
      pinned,
      skip,
      button: () => "Davom etish",
      ready: ({ done }) => !!done[`${card.key}-speak`],
      items: (ctx): Item[] => [
        { kind: "msg", text: "Endi to’liq javobingizni ayting: 2 daqiqagacha." },
        { kind: "practice", id: `${card.key}-speak`, exit: exitSentence(card), help: help(ctx), helpTitle: hard ? "Qo’shilgan gaplar" : "Yordam", steps: Q3_STEPS },
      ],
    },
  ];
}

/** What the student's answer says before any bridge line: this card's intro and the exam-result sentence. */
function ownStart(card: LadderCard, ctx: LessonContext) {
  return [answerForCard(card, ctx.details).start[0], [{ t: "It was the day when I got my " }, { t: ctx.details.exam || "IELTS", k: "detail" as const }, { t: " exam result." }]];
}

/** The two bridge lines of a hard card, as the help during speaking. */
function adaptationHelp(card: LadderCard, ctx: LessonContext) {
  const start = q1Sentences(card, ctx.details)[0].map((p) => p.t).join("");
  const end = endForCard(card, ctx.details);
  const added = end[end.length - 2].map((p) => p.t).join("");
  return [{ text: `BOSHIGA: ${start}` }, { text: `OXIRIGA: ${added}` }, { text: `Yopilish: the ${card.closing} of my life` }];
}

/** Screens 6.5–6.7 (Team) and 6.8–6.10 (Tradition): show, then teach the bridge, then the example. */
function adaptationScreens(card: LadderCard): Screen[] {
  const skip = skipCard(card.key);
  const team = card.key === "team";
  const pinned = { taskId: card.id } as const;
  const bridgeMessages = team
    ? [
        "Bunday mavzular kelishi ham normal holat. Bunday holatda bitta yo’l bor: butun speakingni o’zgartirmaymiz. Hikoyani ‘I’ (men) deb gapirgan edik, uni ‘we’ ga ham o’zgartirmaymiz, chunki adashib ketishingiz mumkin. Shunchaki ‘ko’prik’ (bridge) usulidan foydalanamiz.",
        "Bu usul — tayyor strukturamizga 2 ta gap qo’shib, speakingni ‘flexible’ (moslashuvchan) qilish. Eslasangiz, javobimiz 3 qismdan iborat va o’rtasi hech qachon o’zgarmaydi. Mavzu qiyin chiqsa, faqat boshiga va oxiriga bittadan gap qo’shamiz.",
        "Mavzu team haqida so’rayotgani uchun o’zimizga sherik topamiz. Tasavvur qilamiz, do’stlaringiz ismi:",
      ]
    : [
        "Xuddi shu ko’prik usuli. Mavzu an’ana haqida so’rayotgani uchun, oilamizda bitta an’ana borligini tasavvur qilamiz: har bir katta yutuqni birga nishonlash.",
      ];
  return [
    {
      id: `l6-${card.key}-show`,
      pinned: { ...pinned, marks: ["cross", "cross", "check"] },
      skip,
      button: () => (team ? "Bu holatda nima qilinadi?" : "Qanday hal qilamiz?"),
      items: (ctx): Item[] =>
        team
          ? [
              { kind: "msg", text: "Endi qiyinroq savol. Keling, strukturamizni shu savolga qo’yib ko’rib chiqamiz:" },
              { kind: "text", title: "Sizning javobingiz", sentences: ownStart(card, ctx) },
              { kind: "card", lines: [{ text: "jamoa yo’q · rol yo’q", mark: "cross" }] },
              { kind: "msg", text: "Ko’rdingizmi? Hikoyada jamoa ham, rolingiz ham yo’q. 1 va 2-savolga javob chiqmayapti." },
            ]
          : [
              { kind: "msg", text: "Yana bitta qiyin mavzu. Hikoyamizda an’ana ham, oila ham yo’q, shuning uchun 1 va 2-savolga javob chiqmaydi." },
              { kind: "text", title: "Sizning javobingiz", sentences: ownStart(card, ctx) },
              { kind: "card", lines: [{ text: "an’ana yo’q · oila yo’q", mark: "cross" }] },
            ],
    },
    {
      id: `l6-${card.key}-bridge`,
      pinned,
      skip,
      button: () => "Misolni ko’rish",
      ready: ({ details }) => !team || !!details.role,
      items: (ctx): Item[] => [
        ...msgs(...bridgeMessages),
        ...(team
          ? ([
              { kind: "card", lines: [{ text: "Aziz" }, { text: "Sardor" }] },
              { kind: "msg", text: "Rolingizni tanlang:" },
              { kind: "form", id: "team-role", fields: ROLE_FIELD },
            ] as Item[])
          : []),
        ...(!team || ctx.details.role
          ? ([
              { kind: "text", title: "① BOSHIGA", sentences: q1Sentences(card, ctx.details), q: 1 },
              { kind: "text", title: "② OXIRIGA", sentences: endForCard(card, ctx.details).slice(-2), q: 2 },
              { kind: "msg", text: "Faqat yetishmayotgan gaplarni qo’shing, qolgani o’sha-o’sha." },
            ] as Item[])
          : []),
      ],
    },
    {
      id: `l6-${card.key}-example`,
      pinned,
      skip,
      button: () => "Endi siz",
      items: (ctx): Item[] => {
        const a = answerForCard(card, ctx.details);
        return [
          {
            kind: "audio",
            speaker: team ? "Team" : "Tradition",
            seconds: 120,
            listen: true,
            text: answerPlain(card, ctx.details),
            sentences: [...a.start, ...a.middle, ...a.end, ...a.q3],
          },
          { kind: "msg", text: "Faqat 2 ta gap qo’shildi, qolgani — o’sha hikoya." },
        ];
      },
    },
  ];
}

const easyAndNormal = LADDER.filter((c) => c.level !== "hard");
const hard = LADDER.filter((c) => c.level === "hard");

/** Part 2, lesson 6 text (Uzbek): the practice ladder (screens 6.1–6.11). Starts with the 20-second warm-up. */
export const PART2_LESSON_6: LessonFlow = {
  step: "part-2-lesson-6",
  title: "Part 2 · 6-dars",
  number: 6,
  tracker: TRACK.q3Done,
  next: { href: "/learn/part-2-lesson-7", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l6-warmup",
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "20 soniya: butun javobingizni tayanch so’zlardan eslab ko’ring." },
        {
          kind: "warmup",
          seconds: 20,
          cues: [
            { chunk: "start", name: "BOSHI", words: CUES.start.slice(0, 3) },
            { chunk: "middle1", name: "O’RTASI", words: ["teacher", "if", "effort", "progress"] },
            { chunk: "end", name: "OXIRI", words: CUES.end.slice(0, 3) },
          ],
        },
      ],
    },
    {
      id: "l6-1",
      button: () => "Birinchi savol",
      items: (ctx): Item[] => [
        ...msgs("Endi to’liq javobingizni haqiqiy savollarda sinaymiz.", "Avval oson savollar: faqat bir nechta so’z almashadi. Keyin qiyinroqlari."),
        {
          kind: "card",
          lines: (["easy", "normal", "hard"] as const).map((level) => ({
            text: `${LEVEL_LABEL[level]} · ${LADDER.filter((c) => c.level === level).map((c) => c.title).join(", ")}`,
          })),
        },
        ...msgs("Har bir savolda imtihondagi kabi: 1 daqiqa tayyorlanish, 2 daqiqa gapirish."),
        ...(ctx.intro.daysToExam === 1 ? msgs("Sizda 1 kun bor: har bir darajadan bitta savol, jami 3 ta.") : []),
      ],
    },
    ...easyAndNormal.flatMap(practiceScreens),
    ...hard.flatMap((card) => [...adaptationScreens(card), ...practiceScreens(card)]),
    {
      id: "l6-summary",
      finish: true,
      tracker: TRACK.q3Done,
      button: () => "Darhol bilib olish",
      shape: () => "correct",
      items: (ctx): Item[] => [
        { kind: "msg", text: "✓ Zo’r! Bitta javob bilan 3 xil darajadagi savollarga javob berdingiz." },
        {
          kind: "card",
          title: "Bajarilgan savollar",
          lines: LADDER.filter((c) => ctx.done[`${c.key}-speak`]).map((c) => {
            const seconds = ctx.times[`${c.key}-speak`] ?? 0;
            return { text: `${c.title} · ${LEVEL_LABEL[ladderCard(c.key).level]} · ${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`, mark: "check" as const };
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
