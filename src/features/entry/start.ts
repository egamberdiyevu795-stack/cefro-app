import type { ExamWhen } from "@/content/lesson-flow/speaking-intro";

/** "Bepul boshlash" on the landing page opens this page: one easy question, then the first lesson (Umid, 29 Dec). */
export const START_PATH = "/start";

/**
 * Umid's own words, approved 13 Dec (the question stood at the end of "Speakingga tanishtiruv" then, commit d27889e).
 * The answer is kept with the part picked at the end of that lesson: it decides how often Home asks for the exact date
 * (ExamDatePrompt) and the one comeback reminder of a student with more than 3 months left.
 */
export const START = {
  question: "Imtihoningizga qancha qoldi?",
  options: [
    ["lt2w", "2 haftadan kam"],
    ["lt1m", "1 oygacha"],
    ["1to3m", "1–3 oy"],
    ["gt3m", "3 oydan ko‘p"],
    ["unknown", "Bilmayman"],
  ] satisfies [ExamWhen, string][],
} as const;
