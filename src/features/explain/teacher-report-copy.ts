/*
 * The teacher report's own words (task C).
 *   APPROVED (Umid's compact card, 20 Dec): mainTitle, better, retry. focusTag approved by Umid on 21 Dec.
 *   PLACEHOLDER (23 Dec): modelAnswer, the label of a model answer shown when the student skipped the question. It reuses
 *   "Yaxshiroq javob" until Umid writes its own label.
 * Everything else on the card is Umid's approved sentences (quick-win-copy.ts, copy.ts) or the student's own words.
 */
export const TEACHER_REPORT_COPY = {
  mainTitle: "Asosiy to‘siq",
  better: "Yaxshiroq javob",
  retry: "Qayta topshirish",
  /** The tag on the highlighted lesson of a course page opened from a report. */
  focusTag: "Sizga shu dars kerak",
  /** PLACEHOLDER until Umid writes it: the label of a model answer for a skipped question. */
  modelAnswer: "Yaxshiroq javob",
} as const;
