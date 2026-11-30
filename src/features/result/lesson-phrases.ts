/*
 * The score lines the lessons teach (the green sentences of the model answer) and where a student's own transcript uses
 * them. The result page shows the ones they used, quoted from what they said. Pure and browser-safe.
 */
export interface LessonPhrase {
  id: string;
  /** What the line is, for the list (English, as the student says it). */
  label: string;
  /** Matches the words in a transcript (case-insensitive). */
  pattern: RegExp;
}

export const LESSON_PHRASES: readonly LessonPhrase[] = [
  { id: "perfect", label: "I have had many …, but this one is special for me", pattern: /\bi have had many\b[^.!?]*?\bbut\b[^.!?]*?\bspecial\b[^.!?]*/i },
  { id: "relative", label: "It was the day when …", pattern: /\bit was the day when\b[^.!?]*/i },
  { id: "advised", label: "my teacher advised me to learn …", pattern: /\badvised me to learn\b[^.!?]*/i },
  { id: "indirect", label: "how important this advice was", pattern: /\bhow important (this|the) advice was\b/i },
  { id: "conditional", label: "If … had not …, I would never have …", pattern: /\bif\b[^.!?]*?\bhad not\b[^.!?]*?\bi would never have\b[^.!?]*/i },
  { id: "although", label: "Although it was not easy", pattern: /\balthough it was not easy\b/i },
  { id: "effort", label: "put a lot of effort into", pattern: /\bput a lot of effort into\b[^.!?,]*/i },
  { id: "especially", label: "especially when …", pattern: /\bespecially when\b[^.!?,]*/i },
  { id: "instead", label: "instead of giving up", pattern: /\binstead of giving up\b/i },
  { id: "progress", label: "made significant progress", pattern: /\bmade significant progress\b/i },
  { id: "believe", label: "could not believe my eyes", pattern: /\bcould(?: not|n['’]t) believe my eyes\b/i },
  { id: "sothat", label: "so … that I could not sleep", pattern: /\bso\s+\w+\s+that i could(?: not|n['’]t) sleep\b[^.!?]*/i },
  { id: "thanks", label: "Thanks to / Because of this result", pattern: /\b(thanks to|because of) this result\b[^.!?]*/i },
];

export interface UsedPhrase {
  id: string;
  label: string;
  /** The student's own words that matched, cut from the transcript. */
  quote: string;
}

/** The lesson lines used in a transcript, in the order of the lessons, each with the student's own words. */
export function usedLessonPhrases(transcript: string): UsedPhrase[] {
  const out: UsedPhrase[] = [];
  for (const phrase of LESSON_PHRASES) {
    const match = phrase.pattern.exec(transcript);
    if (match) out.push({ id: phrase.id, label: phrase.label, quote: match[0].trim() });
  }
  return out;
}
