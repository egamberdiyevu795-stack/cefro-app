import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { Q3Kind } from "@/content/speaking/part2-q3-kind";

/*
 * Fix cards (decided 29 Nov): after a scored Part 2 attempt, the result page looks for specific problems it has a lesson
 * for and shows ONE short fix card instead of the generic “Biggest fix”: what we saw (the student's own words), what it
 * costs, a 1-minute fix taken from the lesson, and “Qayta urinish”. Detection reads only what the evaluator already
 * produced (which questions were answered, the transcript, the recording length): no extra model call.
 *
 * Pure and browser-safe. Checked in this order, the first that fires wins:
 *   1. q3_time    Question 3 missing and the answer ran ~2:00          → emergency exit at 1:30 (lessons 6 and 7)
 *   2. q3_story   Question 3 answered with the student's own story     → the “people” rule (lessons 1 and 5)
 *                 only when the card's Q3 is tagged "general" (part2-q3-kind.ts): on a "personal" Q3 an answer about
 *                 yourself is right, and an untagged card never fires it (precision over coverage, decided 6 Dec)
 *   3. q1_details Question 1 missing                                   → the START structure (lesson 2)
 *   4. too_short  speech under ~1:30                                   → the MIDDLE (lesson 3)
 */
export type FixCardId = "q3_time" | "q3_story" | "q1_details" | "too_short";

export interface FixCardView {
  id: FixCardId;
  /** Uzbek, like the lessons it comes from. */
  title: string;
  /** What we saw. `quote` is the student's own words (or their time). */
  saw: { label: string; quote: string };
  /** What it costs. */
  cost: string;
  /** The 1-minute fix, and the exact English words to say, when there are any. */
  fix: string;
  words: string | null;
  /** The lesson it comes from (the URL step) and its name. */
  lesson: { step: string; title: string };
}

/** Speech this long (milliseconds) counts as “ran to the end of the 2 minutes”. */
export const RAN_OUT_MS = 110_000;
/** Speech shorter than this counts as too short for the three questions plus the middle. */
export const SHORT_MS = 90_000;

const NOT_ANSWERED = new Set(["missing", "minimal", "off_topic"]);
/** First-person story words: the answer to a general-opinion question should not be about “I … that day”. */
const STORY = /\b(i|my|me|we|our|that day)\b/i;

function lastSentence(text: string): string {
  const parts = text.trim().split(/(?<=[.!?])\s+/).filter(Boolean);
  return (parts[parts.length - 1] ?? text).trim();
}
function firstSentence(text: string): string {
  const match = text.trim().match(/^.*?[.!?](\s|$)/);
  return (match ? match[0] : text).trim();
}
function mmss(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function detectFixCard(result: MultilevelResult, transcript: string, durationMs: number, q3Kind: Q3Kind | null = null): FixCardView | null {
  if (result.part !== 2 || result.scoring.zero_reason) return null;
  const questions = result.assessment.questions;
  const q1 = questions.find((q) => q.id === 1);
  const q3 = questions.find((q) => q.id === 3);
  const q3Missing = !!q3 && NOT_ANSWERED.has(q3.status);
  const text = transcript.trim();

  if (q3Missing && durationMs >= RAN_OUT_MS && text) {
    return {
      id: "q3_time",
      title: "3-savolga vaqt qolmadi",
      saw: { label: `Javobingiz ${mmss(durationMs)} davom etdi va hikoya bilan tugadi. Oxirgi gapingiz`, quote: lastSentence(text) },
      cost: "3-savolga vaqt qolmaydi → maksimal baho 4 emas, 3 (umumiy balingizdan taxminan 2–3 ball)",
      fix: "1:30 da hikoyani tugating va 3-savolga o’ting:",
      words: "In the end, I got my result, and it was the happiest day of my life.",
      lesson: { step: "part-2-lesson-7", title: "Imtihon kuni qoidalari" },
    };
  }

  const q3Said = q3?.evidence.trim() ?? "";
  if (q3Kind === "general" && q3Missing && q3Said && STORY.test(q3Said)) {
    return {
      id: "q3_story",
      title: "3-savolda yana o’z hikoyangizni aytdingiz",
      saw: { label: "3-savolga siz aytdingiz", quote: q3Said },
      cost: "Faqat hikoya aytilsa → 3-savol hisoblanmaydi, maksimal baho 3",
      fix: "“people” so’zi bilan boshlang va 3 qadamni ayting: fikr, sabab, misol.",
      words: "I think people… because… For example, …",
      lesson: { step: "part-2-lesson-1", title: "Uchta savol" },
    };
  }

  if (q1 && NOT_ANSWERED.has(q1.status) && text) {
    return {
      id: "q1_details",
      title: "1-savolga javob chiqmadi",
      saw: { label: "Javobingiz shunday boshlandi", quote: firstSentence(text) },
      cost: "Savolga javob chiqmasa → maksimal baho bittaga tushadi",
      fix: "Har bir mavzuni BOSHI bilan boshlang: qachon, qayerda va kim bilan bo’lganini ayting.",
      words: "I have had many …, but this one is special for me. It was the day when …",
      lesson: { step: "part-2-lesson-2", title: "Javob boshi" },
    };
  }

  // A missed question is the more specific problem: the Biggest fix already names it, so “too short” stays quiet.
  if (durationMs > 0 && durationMs < SHORT_MS && result.scoring.biggest_fix.kind !== "question_coverage") {
    return {
      id: "too_short",
      title: "Javob qisqa",
      saw: { label: "Javobingiz davomiyligi", quote: `${mmss(durationMs)} / 2:00` },
      cost: "Qisqa javobda grammatika va lug’atni ko’rsatishga joy qolmaydi: ball past bo’ladi",
      fix: "O’rtasini to’liq ayting: ustozingiz maslahati, qiyinchilik va natija.",
      words: "Back in 9th grade, my teacher advised me to learn a foreign language.",
      lesson: { step: "part-2-lesson-3a", title: "Javob o’rtasi" },
    };
  }

  return null;
}
