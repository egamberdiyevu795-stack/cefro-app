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
 * 26 Dec: "5 ball olish uchun buning o‘zi yetarli emas … gaplaringiz ichida bitta-ikkita C1 darajadagi gaplarni ishlating".
 */

export interface SayLine {
  /** English, with … where the student's own words go. */
  pattern: string;
  /** The pattern filled in, said about a typical answer. */
  example: string;
  /** Uzbek: where in the answer it goes. */
  where: string;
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
        { pattern: "I have been … for … years.", example: "I have been living in Tashkent for ten years.", where: "o‘zingiz haqingizdagi savolda" },
        { pattern: "…, which is …", example: "It’s a historic city, which is famous for the Registan.", where: "biror joy yoki narsani aytganda" },
      ],
    },
  },
  "1.2": {
    A2: {
      from: "A2",
      to: "B1",
      say: [
        { pattern: "The first picture shows … The second picture shows …", example: "The first picture shows a market. The second picture shows a supermarket.", where: "4-savolda" },
        { pattern: "I think the main reason is that …", example: "I think the main reason is that the food is fresh.", where: "5- va 6-savolda" },
      ],
    },
    B1: {
      from: "B1",
      to: "B1 dan yuqori",
      say: [
        { pattern: "The most striking difference is that …, while …", example: "The most striking difference is that the market is outdoors, while the supermarket is inside a building.", where: "4-savol oxirida" },
        { pattern: "I believe the main reason is that …, which means that …", example: "I believe the main reason is that the food is fresher, which means that people eat better.", where: "5- va 6-savolda" },
      ],
    },
  },
  "2": {
    B1: {
      from: "B1",
      to: "B2",
      say: [
        { pattern: "If … had not …, I would never have …", example: "If my teacher had not given me this advice, I would never have started learning English.", where: "hikoyaning o‘rtasida" },
        { pattern: "Although it was not easy, I …", example: "Although it was not easy, I studied for three hours every day.", where: "hikoyaning o‘rtasida" },
      ],
    },
    B2: {
      from: "B2",
      to: "C1",
      inLessons: false,
      say: [
        { pattern: "Had it not been for …, I would never have …", example: "Had it not been for my father’s advice, I would never have finished school.", where: "hikoyaning oxirida" },
        { pattern: "Not only does it …, but it also …", example: "Not only does it save time, but it also helps people avoid mistakes.", where: "3-savolda" },
      ],
    },
  },
  "3": {
    B1: {
      from: "B1",
      to: "B2",
      say: [
        { pattern: "On the one hand, those who agree with this idea say that …", example: "On the one hand, those who agree with this idea say that phones help students find information quickly.", where: "FOR qismi boshida" },
        { pattern: "…, which means that …", example: "Parents can contact their children, which means that families feel safer.", where: "har bir fikrdan keyin" },
      ],
    },
    B2: {
      from: "B2",
      to: "C1",
      say: [
        { pattern: "While it is true that …, it cannot be denied that …", example: "While it is true that phones are useful, it cannot be denied that they distract students.", where: "AGAINST ga o‘tishda" },
        { pattern: "Taking everything into account, I believe that …, because …", example: "Taking everything into account, I believe that the advantages are more important, because safety comes first.", where: "xulosada" },
      ],
    },
  },
};

export const levelStep = (part: ExamPartId, level: string | undefined): LevelStep | null => STEPS[part][level ?? ""] ?? null;

/** Why this score, and what to do: from Umid's words. */
export const LEVEL_UP_COPY = {
  title: (next: number) => `${next} ball uchun nima kerak?`,
  problem: (from: string, next: number) => `Siz ${from} darajada gapirdingiz, ${next} ball uchun esa buning o‘zi yetarli emas.`,
  action: (to: string) => `Gaplaringiz ichida bitta-ikkita ${to} darajadagi gapni ishlating.`,
  sayTitle: "Mana shu gaplar:",
} as const;

/** A question left without an answer: how to begin it, by the question (1-3 within the part). The lessons' own words. */
const MAIN_REASON: SayLine = { pattern: "I believe the main reason is that …, which means that …", example: "I believe the main reason is that the food is fresher, which means that people eat better.", where: "birinchi gapda" };
const ANSWER_SAY: Record<Exclude<ExamPartId, "3">, readonly SayLine[]> = {
  "1.1": Array<SayLine>(3).fill({ pattern: "…, because … For example, …", example: "I like my school, because my friends are there. For example, we play chess after lessons.", where: "qisqa javobdan keyin" }),
  "1.2": [{ pattern: "The first picture depicts … In contrast, the second picture shows …", example: "The first picture depicts a market. In contrast, the second picture shows a supermarket.", where: "4-savolda" }, MAIN_REASON, MAIN_REASON],
  "2": [
    { pattern: "It was the day when …", example: "It was the day when I got my exam result.", where: "hikoya boshida" },
    { pattern: "In the end, it taught me that …, and I felt really …", example: "In the end, it taught me that hard work pays off, and I felt really proud.", where: "hikoya oxirida" },
    { pattern: "I think people …, because … For example, …", example: "I think people should listen to advice, because it saves them from mistakes. For example, …", where: "3-savolda" },
  ],
};
export const answerSay = (part: ExamPartId, question: number | null): SayLine | null => (part === "3" || question === null ? null : (ANSWER_SAY[part][question - 1] ?? null));

/** The words that fix a quick win; all of them are the lessons' own. Null: no fixed sentence does it. */
export const QUICK_WIN_SAY: Record<QuickWinId, SayLine | null> = {
  "QW-11-SHORT": { pattern: "…, because … For example, …", example: "I like my school, because my friends are there. For example, we play chess after lessons.", where: "qisqa javobdan keyin" },
  "QW-11-NOREASON": { pattern: "…, because … For example, …", example: "I like my school, because my friends are there. For example, we play chess after lessons.", where: "qisqa javobdan keyin" },
  "QW-11-OFFQ": { pattern: "What I like most about … is …", example: "What I like most about my hometown is the people.", where: "birinchi gapda" },
  "QW-12-NOCOMPARE": { pattern: "The most striking difference is that …, while …", example: "The most striking difference is that the market is outdoors, while the supermarket is inside a building.", where: "4-savol oxirida" },
  "QW-12-FOLLOWSHORT": { pattern: "I believe the main reason is that …, which means that … For instance, …", example: "I believe the main reason is that planes are fast, which means that people save time. For instance, …", where: "5- va 6-savolda" },
  "QW-12-CUT": null,
  "QW-2-MISSQ": null,
  "QW-2-Q3STORY": { pattern: "I think people …, because … For example, …", example: "I think people should listen to advice, because it saves them from mistakes. For example, …", where: "3-savolda" },
  "QW-2-NOQ3TIME": { pattern: "I think people …, because … For example, …", example: "I think people should listen to advice, because it saves them from mistakes. For example, …", where: "1:30 da, 3-savolda" },
  "QW-3-READ": { pattern: "…, which means that …", example: "Parents can contact their children, which means that families feel safer.", where: "har bir fikrdan keyin" },
  "QW-3-SIDES": { pattern: "On the other hand, those who disagree also have a point. First of all, …", example: "On the other hand, those who disagree also have a point. First of all, phones distract students.", where: "1:00 da" },
  "QW-3-NOLINKERS": { pattern: "On the one hand, … What’s more, … On the other hand, …", example: "On the one hand, phones are useful. What’s more, they keep children safe. On the other hand, …", where: "fikrlar orasida" },
  "QW-3-NOOPINION": { pattern: "Taking everything into account, I believe that …, because …", example: "Taking everything into account, I believe that the advantages are more important, because safety comes first.", where: "oxirida" },
};
