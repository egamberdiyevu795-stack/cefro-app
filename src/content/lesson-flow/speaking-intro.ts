import { msgs } from "./shared";
import type { ChoiceOption, LessonContext, LessonFlow } from "./types";

/*
 * "Speakingga tanishtiruv" (spec 11 Dec 2026): the first lesson every new student sees. How many points each part gives,
 * which part is easiest to score in, what each part needs, and the student picks the part to start with.
 * Text approved by Umid word for word, except the lines marked DRAFT. Free, no AI, no API call.
 */

export const SPEAKING_INTRO_STEP = "speaking-intro";

/** The part the student picks on the last screen ("Bilmayman" = not sure). */
export type StartPart = "1.1" | "1.2" | "2" | "3" | "unknown";
export const START_PARTS: readonly StartPart[] = ["1.1", "1.2", "2", "3", "unknown"];
export const isStartPart = (v: unknown): v is StartPart => typeof v === "string" && (START_PARTS as readonly string[]).includes(v);

/** Lesson 0 of each part; "Bilmayman" opens Part 1.2 lesson 0, today's default start. */
export const START_HREF: Record<StartPart, string> = {
  "1.1": "/learn/part-1-1-lesson-0",
  "1.2": "/learn/part-1-2-lesson-0",
  "2": "/learn/part-2-lesson-0",
  "3": "/learn/part-3-lesson-0",
  unknown: "/learn/part-1-2-lesson-0",
};

/** The id of the last screen's pick (kept in the lesson's answers). */
export const START_CHOICE_ID = "si-9-part";

// DRAFT (Umid to approve): the small tag on the part the mock result recommends.
export const START_RECOMMENDED_TAG = "Mock natijangiz bo‘yicha tavsiya";

// DRAFT (Umid to approve): screen 9's options.
const START_OPTIONS: ChoiceOption[] = [
  { id: "1.1", label: "Part 1.1: savollarga qisqa javob" },
  { id: "1.2", label: "Part 1.2: ikki rasmni solishtirish" },
  { id: "2", label: "Part 2: 2 daqiqalik hikoya" },
  { id: "3", label: "Part 3: fikrni himoya qilish" },
  { id: "unknown", label: "Bilmayman" },
];

const RIGHT = "To‘g‘ri, Part 1.1 dan ball olish osonroq. Hamma partga deyarli bir xil ball beriladi, lekin mashaqqati har xil.";
// DRAFT (Umid to approve): the reply to a wrong pick on screen 6.
const WRONG = "Aslida Part 1.1 dan ball olish osonroq. Hamma partga deyarli bir xil ball beriladi, lekin mashaqqati har xil.";

// DRAFT (Umid to approve)
export const FREE_CHECK_LINE = "🎁 Part 1.1 va 1.2 ning oxirgi darsida javobingizni sun’iy intellekt **bepul** baholaydi va birinchi natijangiz bilan solishtiradi.";

const startOptions = (ctx: LessonContext): ChoiceOption[] =>
  START_OPTIONS.map((o) => (o.id === ctx.startRecommended ? { ...o, tag: START_RECOMMENDED_TAG } : o));

export const SPEAKING_INTRO: LessonFlow = {
  step: SPEAKING_INTRO_STEP,
  title: "Speakingga tanishtiruv",
  number: null,
  // Only used if the last screen's pick is somehow missing: today's default start.
  next: { href: START_HREF.unknown },
  screens: [
    {
      id: "si-1",
      title: "Speakingga tanishtiruv",
      button: () => "Davom etish",
      // DRAFT (Umid to approve): the skip link, so a new student sent here after sign-up is never trapped.
      leave: { label: "O‘tkazib yuborish", href: "/dashboard" },
      items: () => [
        ...msgs("Bilsangiz kerak, speakingda 3 ta part bor."),
        {
          kind: "card",
          lines: [
            { text: "Lekin har bir partga necha ball berilishini bilasizmi?" },
            { text: "Qaysi partning ballarini olish osonroq ekanligini-chi?" },
            { text: "Yaxshi ball olish uchun har bir Part o‘quvchidan nima talab qilishini-chi?" },
          ],
        },
        ...msgs(
          "Ko‘pchilik buni to‘liq tushunmaydi va speakingdan past natija oladi. Keling, avval shuni yaxshilab tushunib olamiz. Men sizga eng tez yo‘l bilan tushuntirib beraman, siz chalg‘imasdan darsni oxirgacha tugatishingiz kifoya😉",
        ),
      ],
    },
    {
      id: "si-2",
      title: "Part 1.1",
      button: () => "Davom etish",
      items: () =>
        msgs(
          "Part 1.1 da 3 ta savolga javob beramiz. Har biriga 5 soniya tayyorlanish va 30 soniya gapirish vaqti beriladi.",
          "Bu partga **5 ball** beriladi. 5 dan 5 olish uchun A2 (elementary) darajadan balandroq gapirsak yetarli.",
        ),
    },
    {
      id: "si-3",
      title: "Part 1.2",
      button: () => "Davom etish",
      items: () =>
        msgs(
          "Part 1.2 da ikkita rasm beriladi. Ular har doim bir-biriga qarama-qarshi bo‘ladi. 3 ta savolga javob beramiz: birinchisi ikkala rasm haqida, keyingi ikkitasi mavzuga doir qo‘shimcha savol.",
          "Bu partga ham **5 ball** beriladi. Lekin 5 ball olish uchun B1 darajada, ya’ni kuchli B1 da gapirishimiz kerak.",
        ),
    },
    {
      id: "si-4",
      title: "Part 2",
      button: () => "Davom etish",
      items: () =>
        msgs(
          "Part 2 da 1 daqiqa tayyorlanib, 2 daqiqa gapiramiz.",
          "Bunga ham **5 ball** beriladi. Lekin endi B2 darajada gapirishimiz kerak. Ko‘rdingizmi, borgan sari qiyinlashib boradi.",
        ),
    },
    {
      id: "si-5",
      title: "Part 3",
      button: () => "Davom etish",
      items: () =>
        msgs(
          "Part 3 ning sharti oson: ideyalarni o‘zi berib qo‘yadi. 1 daqiqa tayyorlanib, 2 daqiqa gapiramiz.",
          "Bu partga **6 ball** beriladi. Lekin uni olish qiyinroq: C1 darajada gapirishimiz va ichida bog‘lovchilar ishlatishimiz kerak.",
          "Part qiyin demayapman, ball olish qiyinroq.",
        ),
    },
    {
      id: "si-6",
      title: "Savol",
      button: () => "Davom etish",
      items: () => [
        ...msgs("Qaysi biridan 5 ball olish osonroq deb o‘ylaysiz?"),
        {
          kind: "choice",
          id: "si-6-easiest",
          reveal: true,
          ordered: true,
          layout: "stack",
          options: [
            { id: "p11", label: "Part 1.1: 3 ta savolga 30 soniyadan, A2 darajada gapirib", correct: true, right: [RIGHT] },
            { id: "p2", label: "Part 2: 2 daqiqa, B2 darajada gapirib", wrong: [WRONG] },
            { id: "p3", label: "Part 3: 2 daqiqa, C1 darajada, bog‘lovchilar bilan", wrong: [WRONG] },
          ],
        },
      ],
    },
    {
      id: "si-7",
      title: "Aqlli reja",
      button: () => "Davom etish",
      items: () =>
        msgs(
          "Writingda ham shunaqa-ku, to‘g‘rimi? Part 1.1 va 1.2 dan ball oson olinadi, part 2 dan zo‘rg‘a.",
          "Shuning uchun aqlli odam oson partlarni zo‘r qiladi: 1.1 va 1.2 ni, kerak bo‘lsa Part 2 ni ham. Chunki B2 darajada gapirish oson, C1 da gapirish qiyin. Part 3 dan 6 dan 4 ball olsak ham zo‘r.",
          "Biz ham shunday reja qilamiz.",
        ),
    },
    {
      id: "si-8",
      title: "Endi nima qilamiz",
      button: () => "Davom etish",
      items: () => [
        ...msgs(
          "Men o‘rgatadigan texnikalar bilan hammasi oson. Har bir partni bittalab oson yo‘l bilan tushuntirib beraman. Siz faqat darslarni qilib, mashqlarni bajarib borishingiz kerak.",
          "**Maqsad: iloji boricha kamroq dars qilib, ko‘proq natija olish.** Sizning ham vaqtingiz tig‘iz, imtihonga oz vaqt qolgan. Darslarning barchasini ko‘rib chiqqaningizda esa, butunlay boshqa odamga aylanasiz.",
        ),
        // DRAFT (Umid to approve): the free check line. It names only the parts whose last lesson really has a free AI score
        // today (Part 1.1 and 1.2 lesson 7); Part 2's last lesson has free checks without AI, and Part 3 has no lesson 7 yet.
        { kind: "card", lines: [{ text: FREE_CHECK_LINE }] },
      ],
    },
    {
      id: "si-9",
      title: "Qaysi partdan boshlaymiz?",
      finish: true,
      startChoice: START_CHOICE_ID,
      button: () => "Birinchi darsni boshlash",
      ready: (ctx) => isStartPart(ctx.answers[START_CHOICE_ID]),
      items: (ctx) => [
        // DRAFT (Umid to approve): screen 9's question.
        ...msgs("Qaysi partda ko‘proq qiynalasiz? Shu partdan boshlaymiz."),
        { kind: "choice", id: START_CHOICE_ID, free: true, ordered: true, layout: "stack", options: startOptions(ctx) },
      ],
    },
  ],
};
