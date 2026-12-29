import type { ExamPartId } from "@/domain/speaking/exam-part";

/**
 * The daily plan (Umid, 27 Dec): each part's existing lessons grouped into days of about 10–20 minutes, 13 days in all
 * (Part 1.1: 4, Part 1.2: 3, Part 2: 3, Part 3: 3). No lesson changes: a day is only a group of the lessons the maps
 * already list (content/lesson-flow/map.ts), in their order. Every lesson is in exactly one day (day-plan.test.ts checks).
 *
 * DRAFT: every Uzbek title here waits for Umid's approval.
 */
export interface PlanDay {
  /** The day's name on the cards: what the student learns that day. */
  title: string;
  /** The lesson steps of that day, in order. */
  steps: readonly string[];
}

export const DAY_PLAN: Record<ExamPartId, readonly PlanDay[]> = {
  "1.1": [
    // v2 (#190): the free AI test (part-1-1-lesson-7) right after the formula, so day 1 ends with a real score.
    { title: "Qanday javob berish va bepul AI sinov", steps: ["part-1-1-lesson-0", "part-1-1-lesson-1", "part-1-1-lesson-2", "part-1-1-lesson-7"] },
    { title: "Ballni oshiradigan 5 ta gap", steps: ["part-1-1-lesson-3"] },
    { title: "O‘z javoblaringizni tayyorlash", steps: ["part-1-1-lesson-4a", "part-1-1-lesson-4b"] },
    { title: "Imtihon kuni va mashq", steps: ["part-1-1-lesson-5", "part-1-1-lesson-6"] },
  ],
  "1.2": [
    { title: "Rasmni tasvirlash", steps: ["part-1-2-lesson-0", "part-1-2-lesson-1", "part-1-2-lesson-2"] },
    // v2: the free AI test (part-1-2-lesson-7) right after the full answer, so day 2 ends with a real score.
    { title: "3 ta savolga javob va bepul AI sinov", steps: ["part-1-2-lesson-3", "part-1-2-lesson-4", "part-1-2-lesson-7"] },
    { title: "Imtihon kuni va mashq", steps: ["part-1-2-lesson-5", "part-1-2-lesson-6"] },
  ],
  "2": [
    { title: "Javobni qanday boshlash", steps: ["part-2-lesson-0", "part-2-lesson-1", "part-2-lesson-2"] },
    { title: "Hikoyani aytib tugatish va bepul AI tekshiruv", steps: ["part-2-lesson-3a", "part-2-lesson-3b", "part-2-lesson-4", "part-2-lesson-5", "part-2-lesson-8"] },
    { title: "Hikoyani har mavzuga moslash va mashq", steps: ["part-2-lesson-bridge", "part-2-lesson-6", "part-2-lesson-7"] },
  ],
  "3": [
    { title: "Javob qanday tartibda aytiladi", steps: ["part-3-lesson-0", "part-3-lesson-1", "part-3-lesson-2a", "part-3-lesson-2b"] },
    { title: "Fikrni ochib berish va to‘liq javob", steps: ["part-3-lesson-3", "part-3-lesson-4"] },
    { title: "Imtihon kuni va yakuniy sinov", steps: ["part-3-lesson-5", "part-3-lesson-6"] },
  ],
};

/** The parts' names, as on Home (features/dashboard/progress.ts PART_NAMES; kept here so Darslar's browser code stays small). */
export const PLAN_PART_NAMES: Record<ExamPartId, string> = {
  "1.1": "Shaxsiy savollar",
  "1.2": "Rasmlarni solishtirish",
  "2": "Uzun javob",
  "3": "Fikr bildirish",
};

/** Speakingga tanishtiruv's step (content/lesson-flow/speaking-intro.ts), without loading that lesson's content. */
export const INTRO_STEP = "speaking-intro";

/** The parts in the order the cards show them. */
export const PLAN_PART_ORDER: readonly ExamPartId[] = ["1.1", "1.2", "2", "3"];

/**
 * DRAFT (Umid writes the final words): the daily plan's lines. One place, so he can edit them all at once.
 */
export const DAY_PLAN_COPY = {
  pageTitle: "Darslar",
  order: "Tartib",
  total: (doneDays: number, totalDays: number) => `Jami ${doneDays} / ${totalDays} kun`,
  goal: (points: number) => `Maqsad: ${points} ball`,
  daysDone: (done: number, total: number) => `${done} / ${total} kun o‘tildi`,
  recommended: "Tavsiya",
  dayLabel: (n: number) => `${n}-kun`,
  lessons: (count: number) => `${count} ta dars`,
  minutes: (m: number) => `${m} daq`,
  start: "Boshlash",
  continue: "Davom etish",
  introTitle: "Avval: Speakingga tanishtiruv",
  introLine: "Imtihon qanday baholanishi va rejangiz · 5 daq",
  pickerTitle: "Qaysi partdan boshlaysiz?",
  pickerLine: "Istalgan vaqtda o‘zgartirsa bo‘ladi.",
  pickerWhy: { "1.1": "Shaxsiy savollar", "1.2": "Qayerdan boshlashni bilmasangiz", "2": "Uzun javob", "3": "Fikr bildirish" } as Record<ExamPartId, string>,
  pickerDays: (n: number) => `${n} kun`,
  save: "Saqlash",
  aboutMinutes: (m: number) => `~${m} daqiqa`,
  lessonsDone: (done: number, total: number) => `${total} tadan ${done} ta dars tugadi`,
  // Home
  todayOf: (n: number, total: number) => `Bugun · ${n}-kun / ${total}`,
  tomorrow: "Ertaga",
  allLessons: "Barcha darslar",
  doneToday: "Bugungi kun tugadi",
  startTomorrowNow: "Ertangi darsni hozir boshlash",
  // Day end (after a lesson)
  dayFinished: (n: number) => `${n}-kun tugadi`,
  tomorrowCard: (n: number) => `Ertaga · ${n}-kun`,
  /** The day's end, the big word on tomorrow's card (Umid, 29 Dec: "Ertaga" was lost in a small grey line). */
  tomorrowWord: "Ertaga",
  tomorrowDay: (n: number) => `${n}-kun`,
  /** Umid's own words (29 Dec): Duolingo's "I'M COMMITTED". */
  commit: "Ertaga albatta qilaman",
  // Duolingo's streak screen in Uzbek (29 Dec): "1 day streak!" and "Practice each day so your streak won't reset!". DRAFT.
  streakUnit: "kun ketma-ket!",
  streakLine: "Har kuni mashq qiling, shunda ketma-ketligingiz uzilmaydi!",
} as const;
