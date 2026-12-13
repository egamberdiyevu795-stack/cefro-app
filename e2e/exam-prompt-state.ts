/**
 * Browser storage every test starts with: the Home "Speaking imtihoni sanasi" sheet (features/dashboard/ExamDatePrompt.tsx)
 * is snoozed, so it does not cover the page in tests about something else. Tests of the sheet itself clear this key.
 */
export const EXAM_PROMPT_SNOOZE_KEY = "cefro.examPrompt.snoozedUntil";

export function examPromptSnoozed(baseURL: string) {
  return { cookies: [], origins: [{ origin: baseURL, localStorage: [{ name: EXAM_PROMPT_SNOOZE_KEY, value: "99999999999999" }] }] };
}
