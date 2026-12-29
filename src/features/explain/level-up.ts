import type { ExamPartId } from "@/domain/speaking/exam-part";
import type { QuickWinId } from "./quick-win-copy";

/*
 * What the next score needs, as a teacher would hand it over (Umid, 26 Dec): not "use the lesson's phrases" but why this score,
 * what the next one asks for, and the one or two sentences that show it. ONE table for the result page, the "Yaxshiroq javob"
 * rewrite and Cefro's coaching, so they can never say different things.
 *
 * The levels are the rubrics' own (language_cap: Part 2 B2 = at most 4, above B2 = 5 …). A level missing here (below B1 and
 * the like) has no shortcut: the general lines stay.
 *
 * DRAFT Uzbek and DRAFT sentences until Umid approves them. The problem and action lines are built from his own words of
 * 26 Dec: "5 ball olish uchun buning o’zi yetarli emas … gaplaringiz ichida bitta-ikkita C1 darajadagi gaplarni ishlating".
 */

export interface SayLine {
  /** English, with … where the student's own words go. */
  pattern: string;
  /** The pattern filled in, said about a typical answer. */
  example: string;
  /** Uzbek: where in the answer it goes. */
  where: string;
  /** Uzbek for the pattern and for the example, and what goes in each gap of the pattern, in order (27 Dec). */
  uz?: string;
  exampleUz?: string;
  gaps?: readonly string[];
}

/**
 * The four places of a Part 1.2 answer the advice looks at (approved by Umid, 26 Dec). A place the student already said at the
 * next level is praised, never taught again; at most two of the others are given to memorise.
 */
export type SpotId = "describe" | "people" | "difference" | "reason";
interface Spot {
  id: SpotId;
  /** The student's own words that show the place is already strong. */
  said: RegExp;
  praise: string;
  say: SayLine;
}

/** In the order they are offered: what lifts the answer most first. */
export const PART12_SPOTS: readonly Spot[] = [
  {
    id: "difference",
    said: /\b(striking|main|biggest|most (?:noticeable|obvious|significant)) difference\b[^.?!]*\b(while|whereas)\b/i,
    praise: "Farqni zo’r aytdingiz.",
    say: { pattern: "The most striking difference is that …, while …", example: "The most striking difference is that the market is outdoors, while the supermarket is inside a building.", where: "4-savol oxirida", gaps: ["1-rasm", "2-rasm"], uz: "Eng katta farqi shundaki, …, … esa …", exampleUz: "Eng katta farqi shundaki, bozor ochiq havoda, supermarket esa bino ichida." },
  },
  {
    id: "reason",
    said: /\b(main|key|primary) reason\b[^.?!]*\bwhich means\b/i,
    praise: "Sababni zo’r aytdingiz.",
    say: { pattern: "I believe the main reason is that …, which means that …", example: "I believe the main reason is that the food is fresher, which means that people eat better.", where: "5- va 6-savolda", gaps: ["sabab", "natija"], uz: "Menimcha, asosiy sababi shuki, …, ya’ni …", exampleUz: "Menimcha, asosiy sababi shuki, u yerda ovqat yangiroq, ya’ni odamlar yaxshiroq ovqatlanadi." },
  },
  {
    id: "describe",
    said: /\bpicture\s+(?:\w+\s+){0,4}depicts?\b/i,
    praise: "Rasmlarni zo’r tasvirladingiz.",
    say: { pattern: "The first picture depicts … In contrast, the second picture shows …", example: "The first picture depicts a market. In contrast, the second picture shows a supermarket.", where: "4-savol boshida", gaps: ["1-rasm", "2-rasm"], uz: "Birinchi rasmda … tasvirlangan. Ikkinchi rasmda esa … ko’rsatilgan.", exampleUz: "Birinchi rasmda bozor tasvirlangan. Ikkinchi rasmda esa supermarket ko’rsatilgan." },
  },
  {
    id: "people",
    said: /\b(appears?|seems?)\s+to\s+be\b/i,
    praise: "Odamlar holatini zo’r aytdingiz.",
    say: { pattern: "They appear to be …", example: "They appear to be enjoying their time together.", where: "4-savol o’rtasida", gaps: ["nima qilyapti"], uz: "Ular … ko’rinadi.", exampleUz: "Ular birga vaqt o’tkazishdan zavqlanayotganga o’xshaydi." },
  },
];

const MAX_SAY = 2;

/** What to memorise and what to praise, from the student's own transcript. No transcript: the first two places. */
export function part12Spots(transcript: string | null | undefined): { say: SayLine[]; praise: string[] } {
  const text = transcript ?? "";
  const strong = PART12_SPOTS.filter((s) => s.said.test(text));
  return { say: PART12_SPOTS.filter((s) => !strong.includes(s)).slice(0, MAX_SAY).map((s) => s.say), praise: strong.map((s) => s.praise) };
}

export interface LevelStep {
  /** The language level that holds the score, and the one the next score needs, as the student reads them. */
  from: string;
  to: string;
  say: readonly SayLine[];
  /** False: no lesson teaches these sentences yet, so neither the page nor Cefro sends the student to one. */
  inLessons?: false;
}

const STEPS: Record<ExamPartId, Readonly<Record<string, LevelStep>>> = {
  "1.1": {
    A2: {
      from: "A2",
      to: "A2 dan yuqori",
      say: [
        { pattern: "I have been … for … years.", example: "I have been living in Tashkent for ten years.", where: "o’zingiz haqingizdagi savolda", gaps: ["nima qilyapsiz", "nechta"], uz: "Men … yildan beri … kelaman.", exampleUz: "Men o’n yildan beri Toshkentda yashab kelaman." },
        { pattern: "…, which is …", example: "It’s a historic city, which is famous for the Registan.", where: "biror joy yoki narsani aytganda", gaps: ["joy yoki narsa", "u qanday"], uz: "…, u …", exampleUz: "Bu tarixiy shahar, u Registon bilan mashhur." },
      ],
    },
  },
  "1.2": {
    A2: {
      from: "A2",
      to: "B1",
      say: [
        { pattern: "The first picture shows … The second picture shows …", example: "The first picture shows a market. The second picture shows a supermarket.", where: "4-savolda", gaps: ["1-rasm", "2-rasm"], uz: "Birinchi rasmda … Ikkinchi rasmda …", exampleUz: "Birinchi rasmda bozor. Ikkinchi rasmda supermarket." },
        { pattern: "I think the main reason is that …", example: "I think the main reason is that the food is fresh.", where: "5- va 6-savolda", gaps: ["sabab"], uz: "Menimcha, asosiy sababi shuki, …", exampleUz: "Menimcha, asosiy sababi shuki, ovqat yangi." },
      ],
    },
    B1: {
      from: "B1",
      to: "B1 dan yuqori",
      say: [
        { pattern: "The most striking difference is that …, while …", example: "The most striking difference is that the market is outdoors, while the supermarket is inside a building.", where: "4-savol oxirida", gaps: ["1-rasm", "2-rasm"], uz: "Eng katta farqi shundaki, …, … esa …", exampleUz: "Eng katta farqi shundaki, bozor ochiq havoda, supermarket esa bino ichida." },
        { pattern: "I believe the main reason is that …, which means that …", example: "I believe the main reason is that the food is fresher, which means that people eat better.", where: "5- va 6-savolda", gaps: ["sabab", "natija"], uz: "Menimcha, asosiy sababi shuki, …, ya’ni …", exampleUz: "Menimcha, asosiy sababi shuki, u yerda ovqat yangiroq, ya’ni odamlar yaxshiroq ovqatlanadi." },
      ],
    },
  },
  "2": {
    B1: {
      from: "B1",
      to: "B2",
      say: [
        { pattern: "If … had not …, I would never have …", example: "If my teacher had not given me this advice, I would never have started learning English.", where: "hikoyaning o’rtasida", gaps: ["kim", "nima qilgan", "nima bo’lardi"], uz: "Agar … bo’lmaganida, men hech qachon … qilmagan bo’lardim.", exampleUz: "Agar ustozim menga bu maslahatni bermaganida, men hech qachon ingliz tilini o’rganishni boshlamagan bo’lardim." },
        { pattern: "Although it was not easy, I …", example: "Although it was not easy, I studied for three hours every day.", where: "hikoyaning o’rtasida", gaps: ["nima qildingiz"], uz: "Oson bo’lmasa ham, men …", exampleUz: "Oson bo’lmasa ham, men har kuni uch soat o’qidim." },
      ],
    },
    B2: {
      from: "B2",
      to: "C1",
      inLessons: false,
      say: [
        { pattern: "Had it not been for …, I would never have …", example: "Had it not been for my father’s advice, I would never have finished school.", where: "hikoyaning o’rtasida", gaps: ["kim yoki nima", "nima bo’lardi"], uz: "… bo’lmaganida, men hech qachon … qilmagan bo’lardim.", exampleUz: "Otamning maslahati bo’lmaganida, men maktabni hech qachon tugatmagan bo’lardim." },
        { pattern: "Not only does it …, but it also …", example: "Not only does it save time, but it also helps people avoid mistakes.", where: "3-savolda", gaps: ["1-foyda", "2-foyda"], uz: "U nafaqat …, balki … ham.", exampleUz: "U nafaqat vaqtni tejaydi, balki odamlarga xatolardan qochishga ham yordam beradi." },
      ],
    },
  },
  "3": {
    B1: {
      from: "B1",
      to: "B2",
      say: [
        { pattern: "On the one hand, those who agree with this idea say that …", example: "On the one hand, those who agree with this idea say that phones help students find information quickly.", where: "FOR qismi boshida", gaps: ["fikr"], uz: "Bir tomondan, bu fikrga qo’shiladiganlar … deydi.", exampleUz: "Bir tomondan, bu fikrga qo’shiladiganlar telefon o’quvchilarga ma’lumotni tez topishga yordam beradi, deydi." },
        { pattern: "…, which means that …", example: "Parents can contact their children, which means that families feel safer.", where: "har bir fikrdan keyin", gaps: ["fikr", "natija"], uz: "…, ya’ni …", exampleUz: "Ota-onalar bolalari bilan bog’lana oladi, ya’ni oila o’zini xavfsizroq his qiladi." },
      ],
    },
    B2: {
      from: "B2",
      to: "C1",
      say: [
        { pattern: "While it is true that …, it cannot be denied that …", example: "While it is true that phones are useful, it cannot be denied that they distract students.", where: "AGAINST ga o’tishda", gaps: ["1-tomon", "2-tomon"], uz: "… to’g’ri bo’lsa ham, …ni inkor qilib bo’lmaydi.", exampleUz: "Telefon foydali ekani to’g’ri bo’lsa ham, u o’quvchilarni chalg’itishini inkor qilib bo’lmaydi." },
        { pattern: "Taking everything into account, I believe that …, because …", example: "Taking everything into account, I believe that the advantages are more important, because safety comes first.", where: "xulosada", gaps: ["fikringiz", "sabab"], uz: "Hammasini hisobga olsak, menimcha, …, chunki …", exampleUz: "Hammasini hisobga olsak, menimcha, foydali tomonlari muhimroq, chunki xavfsizlik birinchi o’rinda." },
      ],
    },
  },
};

export const levelStep = (part: ExamPartId, level: string | undefined): LevelStep | null => STEPS[part][level ?? ""] ?? null;

/** Why this score, and what to do: from Umid's words. */
export const LEVEL_UP_COPY = {
  title: (next: number) => `${next} ball uchun nima kerak?`,
  problem: (from: string, next: number) => `Siz ${from} darajada gapirdingiz, ${next} ball uchun esa buning o’zi yetarli emas.`,
  action: (to: string) => `Gaplaringiz ichida bitta-ikkita ${to} darajadagi gapni ishlating.`,
  sayTitle: "Mana shu gaplar:",
  /** The result page's own lines (Umid's text, 26 Dec). `answered`: every question got an answer. */
  missing: (next: number) => `${next} ballgacha bitta narsa yetishmayapti`,
  why: ({ answered, to, say, part }: { answered: boolean; to: string; say: number; part: string }) => {
    const few = `${to} darajadagi gaplaringiz kam.`;
    const start = answered ? `Savollarning hammasiga javob beribsiz, ammo ${few}` : few;
    return say === 0 ? start : `${start} Shu ${say} ta gapni yodlang va Part ${part} da har safar ishlating: nima deyishingiz doim aniq bo’ladi, darajangiz ham ko’tariladi.`;
  },
  /** DRAFT: all four places of Part 1.2 are strong already, so no sentence is given; the student's own one is raised. */
  allSaid: "Savollarning hammasiga javob beribsiz, kerakli gaplarni ham aytibsiz. Endi o’z gaplaringizni bir pog’ona kuchliroq qiling.",
  usage: "Gapda ishlatilishi",
  closer: (next: number) => `${next} ballga yaqinroq javobingiz`,
  /** DRAFT for one sentence; Umid's for two. */
  dontLearnAll: (n: number) => (n > 0 ? `Hammasini yodlamang. Faqat ${n} ta belgilangan gapni oling va qayta topshirishda ishlating.` : "Hammasini yodlamang. Belgilangan joylarini qayta topshirishda ishlating."),
  hiddenLater: "Yozish boshlanganda gaplar yashiriladi",
} as const;

/** A question left without an answer: how to begin it, by the question (1-3 within the part). The lessons' own words. */
const MAIN_REASON: SayLine = { pattern: "I believe the main reason is that …, which means that …", example: "I believe the main reason is that the food is fresher, which means that people eat better.", where: "birinchi gapda", gaps: ["sabab", "natija"], uz: "Menimcha, asosiy sababi shuki, …, ya’ni …", exampleUz: "Menimcha, asosiy sababi shuki, u yerda ovqat yangiroq, ya’ni odamlar yaxshiroq ovqatlanadi." };
const ANSWER_SAY: Record<Exclude<ExamPartId, "3">, readonly SayLine[]> = {
  "1.1": Array<SayLine>(3).fill({ pattern: "…, because … For example, …", example: "I like my school, because my friends are there. For example, we play chess after lessons.", where: "qisqa javobdan keyin", gaps: ["qisqa javob", "sabab", "misol"], uz: "…, chunki … Masalan, …", exampleUz: "Maktabim yoqadi, chunki do’stlarim o’sha yerda. Masalan, darsdan keyin shaxmat o’ynaymiz." }),
  "1.2": [{ pattern: "The first picture depicts … In contrast, the second picture shows …", example: "The first picture depicts a market. In contrast, the second picture shows a supermarket.", where: "4-savolda", gaps: ["1-rasm", "2-rasm"], uz: "Birinchi rasmda … tasvirlangan. Ikkinchi rasmda esa … ko’rsatilgan.", exampleUz: "Birinchi rasmda bozor tasvirlangan. Ikkinchi rasmda esa supermarket ko’rsatilgan." }, MAIN_REASON, MAIN_REASON],
  "2": [
    { pattern: "It was the day when …", example: "It was the day when I got my exam result.", where: "hikoya boshida", gaps: ["nima bo’ldi"], uz: "O’sha kuni …", exampleUz: "O’sha kuni men imtihon natijamni oldim." },
    { pattern: "In the end, it taught me that …, and I felt really …", example: "In the end, it taught me that hard work pays off, and I felt really proud.", where: "hikoya oxirida", gaps: ["nimani o’rgandingiz", "his"], uz: "Oxirida bu menga … o’rgatdi va o’zimni juda … his qildim.", exampleUz: "Oxirida bu menga mehnat o’z mevasini berishini o’rgatdi va men juda faxrlandim." },
    { pattern: "I think people …, because … For example, …", example: "I think people should listen to advice, because it saves them from mistakes. For example, my brother chose a good job thanks to our father.", where: "3-savolda", gaps: ["nima qilishi kerak", "sabab", "misol"], uz: "Menimcha, odamlar …, chunki … Masalan, …", exampleUz: "Menimcha, odamlar maslahatga quloq solishi kerak, chunki u xatolardan saqlaydi. Masalan, akam otamizning maslahati bilan yaxshi kasb tanlagan." },
  ],
};
export const answerSay = (part: ExamPartId, question: number | null): SayLine | null => (part === "3" || question === null ? null : (ANSWER_SAY[part][question - 1] ?? null));

/** The words that fix a quick win; all of them are the lessons' own. Null: no fixed sentence does it. */
export const QUICK_WIN_SAY: Record<QuickWinId, SayLine | null> = {
  "QW-11-SHORT": { pattern: "…, because … For example, …", example: "I like my school, because my friends are there. For example, we play chess after lessons.", where: "qisqa javobdan keyin", gaps: ["qisqa javob", "sabab", "misol"], uz: "…, chunki … Masalan, …", exampleUz: "Maktabim yoqadi, chunki do’stlarim o’sha yerda. Masalan, darsdan keyin shaxmat o’ynaymiz." },
  "QW-11-NOREASON": { pattern: "…, because … For example, …", example: "I like my school, because my friends are there. For example, we play chess after lessons.", where: "qisqa javobdan keyin", gaps: ["qisqa javob", "sabab", "misol"], uz: "…, chunki … Masalan, …", exampleUz: "Maktabim yoqadi, chunki do’stlarim o’sha yerda. Masalan, darsdan keyin shaxmat o’ynaymiz." },
  "QW-11-OFFQ": { pattern: "What I like most about … is …", example: "What I like most about my hometown is the people.", where: "birinchi gapda", gaps: ["nima haqida", "nima yoqadi"], uz: "… haqida menga eng yoqadigani …", exampleUz: "Shahrimning menga eng yoqadigan tomoni odamlari." },
  "QW-12-NOCOMPARE": { pattern: "The most striking difference is that …, while …", example: "The most striking difference is that the market is outdoors, while the supermarket is inside a building.", where: "4-savol oxirida", gaps: ["1-rasm", "2-rasm"], uz: "Eng katta farqi shundaki, …, … esa …", exampleUz: "Eng katta farqi shundaki, bozor ochiq havoda, supermarket esa bino ichida." },
  "QW-12-FOLLOWSHORT": { pattern: "I believe the main reason is that …, which means that … For instance, …", example: "I believe the main reason is that planes are fast, which means that people save time. For instance, my uncle flies to work every week.", where: "5- va 6-savolda", gaps: ["sabab", "natija", "misol"], uz: "Menimcha, asosiy sababi shuki, …, ya’ni … Masalan, …", exampleUz: "Menimcha, asosiy sababi shuki, samolyot tez, ya’ni odamlar vaqtni tejaydi. Masalan, amakim har hafta ishga samolyotda boradi." },
  "QW-12-CUT": null,
  "QW-2-MISSQ": null,
  "QW-2-Q3STORY": { pattern: "I think people …, because … For example, …", example: "I think people should listen to advice, because it saves them from mistakes. For example, my brother chose a good job thanks to our father.", where: "3-savolda", gaps: ["nima qilishi kerak", "sabab", "misol"], uz: "Menimcha, odamlar …, chunki … Masalan, …", exampleUz: "Menimcha, odamlar maslahatga quloq solishi kerak, chunki u xatolardan saqlaydi. Masalan, akam otamizning maslahati bilan yaxshi kasb tanlagan." },
  "QW-2-NOQ3TIME": { pattern: "I think people …, because … For example, …", example: "I think people should listen to advice, because it saves them from mistakes. For example, my brother chose a good job thanks to our father.", where: "1:30 da, 3-savolda", gaps: ["nima qilishi kerak", "sabab", "misol"], uz: "Menimcha, odamlar …, chunki … Masalan, …", exampleUz: "Menimcha, odamlar maslahatga quloq solishi kerak, chunki u xatolardan saqlaydi. Masalan, akam otamizning maslahati bilan yaxshi kasb tanlagan." },
  "QW-3-READ": { pattern: "…, which means that …", example: "Parents can contact their children, which means that families feel safer.", where: "har bir fikrdan keyin", gaps: ["fikr", "natija"], uz: "…, ya’ni …", exampleUz: "Ota-onalar bolalari bilan bog’lana oladi, ya’ni oila o’zini xavfsizroq his qiladi." },
  "QW-3-SIDES": { pattern: "On the other hand, those who disagree also have a point. First of all, …", example: "On the other hand, those who disagree also have a point. First of all, phones distract students.", where: "1:00 da", gaps: ["qarshi fikr"], uz: "Boshqa tomondan, qo’shilmaydiganlar ham haq. Avvalo, …", exampleUz: "Boshqa tomondan, qo’shilmaydiganlar ham haq. Avvalo, telefon o’quvchilarni chalg’itadi." },
  "QW-3-NOLINKERS": { pattern: "On the one hand, … What’s more, … On the other hand, …", example: "On the one hand, phones are useful. What’s more, they keep children safe. On the other hand, they distract students.", where: "fikrlar orasida", gaps: ["1-fikr", "2-fikr", "qarshi fikr"], uz: "Bir tomondan, … Bundan tashqari, … Boshqa tomondan, …", exampleUz: "Bir tomondan, telefon foydali. Bundan tashqari, u bolalarni xavfsiz saqlaydi. Boshqa tomondan, u o’quvchilarni chalg’itadi." },
  "QW-3-NOOPINION": { pattern: "Taking everything into account, I believe that …, because …", example: "Taking everything into account, I believe that the advantages are more important, because safety comes first.", where: "oxirida", gaps: ["fikringiz", "sabab"], uz: "Hammasini hisobga olsak, menimcha, …, chunki …", exampleUz: "Hammasini hisobga olsak, menimcha, foydali tomonlari muhimroq, chunki xavfsizlik birinchi o’rinda." },
};

/** Below B2 the closing sentence is the approved line's own simple one (quick-win-copy.ts): "Taking everything into account" is C1 and too hard to memorise (Umid, 27 Dec). */
const SIMPLE_OPINION: SayLine = { pattern: "In my opinion, …, because …", example: "In my opinion, the advantages are more important, because safety comes first.", where: "oxirida", gaps: ["fikringiz", "sabab"], uz: "Menimcha, …, chunki …", exampleUz: "Menimcha, foydali tomonlari muhimroq, chunki xavfsizlik birinchi o’rinda." };

/** The sentence for a quick win, never more than one level above the student's own. */
export const quickWinSay = (id: QuickWinId, level: string | undefined): SayLine | null => (id === "QW-3-NOOPINION" && (level === "below_B1" || level === "B1") ? SIMPLE_OPINION : QUICK_WIN_SAY[id]);
